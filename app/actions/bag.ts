"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cartItem, hold } from "@/lib/db/schema";
import { getOrCreateCart } from "@/lib/cart";
import { acquireHold, releaseHold } from "@/lib/holds";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/client-ip";

/**
 * How many one-of-a-kind pieces one bag may reserve at once. Each reservation
 * takes a piece off sale for everyone else, and the catalogue is a handful of
 * pieces, so a single visitor must not be able to hold all of it.
 */
const MAX_RESERVED_PER_BAG = 3;

/**
 * Bag mutations. Each one is the only supported way to change bag state — the
 * client never posts a price, a hold expiry, or an availability decision.
 */

export type AddToBagResult =
  | { ok: true; expiresAt: string | null }
  | {
      ok: false;
      reason: "sold" | "held-by-other" | "unavailable" | "bag-full" | "rate-limited";
    };

export async function addToBag(
  slug: string,
  size?: string | null,
): Promise<AddToBagResult> {
  const db = await getDb();

  const target = await db.query.piece.findFirst({
    where: (t, { eq: e }) => e(t.slug, slug),
    columns: {
      id: true,
      priceCents: true,
      availability: true,
      soldAt: true,
    },
  });

  if (
    !target ||
    target.soldAt ||
    (target.availability !== "unique" && target.availability !== "order")
  ) {
    return { ok: false, reason: "sold" };
  }

  const throttle = await rateLimit(`bag-add:${await getClientIp()}`, {
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (!throttle.ok) return { ok: false, reason: "rate-limited" };

  const { id: cartId } = await getOrCreateCart();

  // One-of-a-kind pieces must win a hold before they can enter any bag.
  let expiresAt: string | null = null;
  // Priced on request: there is no figure to charge, so it cannot be bought
  // from the bag. The product page offers an enquiry instead.
  if (target.priceCents <= 0) return { ok: false, reason: "unavailable" };

  if (target.availability === "unique") {
    // Reservations this bag already holds on OTHER pieces. Re-adding a piece
    // it already holds only refreshes that hold, so it is not counted.
    const [others] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(hold)
      .where(
        and(
          eq(hold.cartId, cartId),
          ne(hold.pieceId, target.id),
          isNull(hold.releasedAt),
          // Pieces already ordered are no longer in the bag.
          isNull(hold.orderId),
          sql`${hold.expiresAt} > now()`,
        ),
      );
    if ((others?.n ?? 0) >= MAX_RESERVED_PER_BAG) {
      return { ok: false, reason: "bag-full" };
    }

    const held = await acquireHold(target.id, cartId);
    if (!held.ok) {
      return {
        ok: false,
        reason: held.reason === "held-by-other" ? "held-by-other" : "sold",
      };
    }
    expiresAt = held.expiresAt.toISOString();
  }

  await db
    .insert(cartItem)
    .values({
      cartId,
      pieceId: target.id,
      size: size ?? null,
      // Price is read from the DB, never accepted from the client.
      unitPriceCents: target.priceCents,
    })
    .onConflictDoUpdate({
      target: [cartItem.cartId, cartItem.pieceId],
      set: { size: size ?? null },
    });

  revalidateTag(`piece:${slug}`);
  revalidatePath("/bag");
  return { ok: true, expiresAt };
}

export async function removeFromBag(slug: string) {
  const db = await getDb();
  const { id: cartId } = await getOrCreateCart();

  const target = await db.query.piece.findFirst({
    where: (t, { eq: e }) => e(t.slug, slug),
    columns: { id: true },
  });
  if (!target) return;

  await db
    .delete(cartItem)
    .where(and(eq(cartItem.cartId, cartId), eq(cartItem.pieceId, target.id)));

  // Releasing the hold is what returns the piece to the catalogue.
  await releaseHold(target.id, cartId);

  revalidateTag(`piece:${slug}`);
  revalidatePath("/bag");
  revalidatePath("/collection");
}

export async function setLineOptions(
  slug: string,
  opts: { engraving?: string | null; giftWrap?: boolean },
) {
  const db = await getDb();
  const { id: cartId } = await getOrCreateCart();

  const target = await db.query.piece.findFirst({
    where: (t, { eq: e }) => e(t.slug, slug),
    columns: { id: true },
  });
  if (!target) return;

  await db
    .update(cartItem)
    .set({
      ...(opts.engraving !== undefined ? { engraving: opts.engraving } : {}),
      ...(opts.giftWrap !== undefined ? { giftWrap: opts.giftWrap } : {}),
    })
    .where(and(eq(cartItem.cartId, cartId), eq(cartItem.pieceId, target.id)));

  revalidatePath("/bag");
}

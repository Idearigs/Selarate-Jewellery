"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { hold, order, orderEvent, orderItem, orderNote, piece } from "@/lib/db/schema";
import { markOrderPaid, markOrderRefunded } from "@/lib/orders";
import { getProvider } from "@/lib/payments";
import { requirePermission } from "@/lib/auth";

/** Order actions from the right rail of the order detail view. */

async function logEvent(orderId: string, type: string, body: string, actor: string) {
  const db = await getDb();
  await db.insert(orderEvent).values({ orderId, type, body, actor });
}

/**
 * The moves an order may make, keyed by where it is now.
 *
 * This used to accept any of four statuses from any state, so a delivered
 * order could be sent back to the bench and a paid order could be marked
 * cancelled with the money still taken. A paid order is undone by refunding
 * it, never by cancelling; cancelling is for a reservation nobody has paid for.
 */
const NEXT: Record<string, string[]> = {
  enquiry: ["cancelled"],
  paid: ["in_studio", "dispatched"],
  in_studio: ["dispatched"],
  dispatched: ["delivered"],
};

export type OrderActionResult = { error?: string };

export async function advanceOrder(
  orderId: string,
  status: string,
): Promise<OrderActionResult> {
  const user = await requirePermission("orders");
  const db = await getDb();

  const current = await db.query.order.findFirst({
    where: (t, { eq: e }) => e(t.id, orderId),
    columns: { status: true },
  });
  if (!current) return { error: "That order no longer exists." };

  if (!NEXT[current.status]?.includes(status)) {
    return {
      error: `An order that is ${current.status.replace("_", " ")} cannot be marked ${status.replace("_", " ")}.`,
    };
  }

  const moved = await db
    .update(order)
    .set({ status: status as never })
    // Guarded on the status just read, so two people pressing different
    // buttons at once cannot both win.
    .where(and(eq(order.id, orderId), eq(order.status, current.status)))
    .returning({ id: order.id });
  if (moved.length === 0) {
    return { error: "This order was just changed by someone else. Reload and try again." };
  }

  if (status === "cancelled") {
    // Give the pieces back. Cancelling used to change the label only: the
    // reservation stayed live and the piece stayed off sale for up to
    // fourteen days with no order behind it.
    const released = await db
      .update(hold)
      .set({ releasedAt: new Date() })
      .where(and(eq(hold.orderId, orderId), isNull(hold.releasedAt)))
      .returning({ pieceId: hold.pieceId });

    for (const { pieceId } of released) {
      const row = await db.query.piece.findFirst({
        where: (t, { eq: e }) => e(t.id, pieceId),
        columns: { slug: true },
      });
      if (row) revalidateTag(`piece:${row.slug}`);
    }
    revalidatePath("/collection");
    revalidatePath("/");
  }

  await logEvent(orderId, status, `Marked ${status.replace("_", " ")}`, user.email);
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  return {};
}

/**
 * Confirm that a wire transfer has arrived.
 *
 * The manual counterpart to the card webhook: it runs the same markOrderPaid,
 * so a sale converts holds and marks pieces sold through one code path.
 * Requires `financials` — a bench assistant can move an order along but cannot
 * declare money received.
 */
export async function confirmWirePayment(
  orderId: string,
): Promise<OrderActionResult> {
  const user = await requirePermission("financials");
  const db = await getDb();

  const current = await db.query.order.findFirst({
    where: (t, { eq: e }) => e(t.id, orderId),
    columns: { status: true },
  });
  if (!current) return { error: "That order no longer exists." };
  if (current.status === "cancelled") {
    return { error: "This order was cancelled and its pieces released." };
  }
  // Already confirmed — a double click or a stale tab. Nothing to do.
  if (current.status !== "enquiry") return {};

  // Every one-of-a-kind piece on the order must still be reserved for it. A
  // wire reservation lapses after fourteen days, after which the piece goes
  // back on sale; confirming a lapsed order used to mark it paid anyway, and
  // if someone else had reserved or bought the piece by then it was sold
  // twice. Better to stop here and let the studio sort it out by hand.
  const items = await db
    .select({
      name: orderItem.name,
      pieceId: piece.id,
      availability: piece.availability,
      soldAt: piece.soldAt,
    })
    .from(orderItem)
    .innerJoin(piece, eq(piece.id, orderItem.pieceId))
    .where(eq(orderItem.orderId, orderId));

  for (const item of items) {
    if (item.availability !== "unique") continue;

    const [reserved] = await db
      .select({ id: hold.id })
      .from(hold)
      .where(
        and(
          eq(hold.orderId, orderId),
          eq(hold.pieceId, item.pieceId),
          isNull(hold.releasedAt),
        ),
      );

    if (item.soldAt || !reserved) {
      return {
        error: `${item.name} is no longer reserved for this order — the reservation lapsed or the piece has sold. Check the piece before taking this payment.`,
      };
    }
  }

  const result = await markOrderPaid(orderId, `wire:confirmed:${Date.now()}`);

  if (!result.changed) {
    return { error: "This order was just changed by someone else. Reload and check it." };
  }
  await logEvent(orderId, "paid", "Wire transfer confirmed by studio", user.email);

  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  revalidatePath("/collection");
  return {};
}

export async function refundOrder(
  orderId: string,
): Promise<OrderActionResult> {
  const user = await requirePermission("financials");
  const db = await getDb();

  const row = await db.query.order.findFirst({
    where: (t, { eq: e }) => e(t.id, orderId),
  });
  if (!row) return { error: "That order no longer exists." };

  // Only an order that was paid can be refunded. A reservation that was never
  // paid, or one already cancelled or refunded, has no money to give back.
  if (!["paid", "in_studio", "dispatched", "delivered"].includes(row.status)) {
    return { error: "This order has not been paid, so there is nothing to refund." };
  }

  // Card refunds go back through the gateway; wire refunds are a bank transfer
  // the studio makes by hand, so the provider refuses and we only record it.
  if (row.paymentProvider === "stripe" && row.paymentRef) {
    try {
      await getProvider("stripe").refund(row.paymentRef, row.totalCents);
    } catch (error) {
      console.error("[refund] gateway refused", error);
      throw new Error("The gateway refused the refund. Check the dashboard.");
    }
  }

  await markOrderRefunded(orderId, row.totalCents);
  await logEvent(orderId, "refunded", "Refund issued", user.email);
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  return {};
}

/** Internal note. Never rendered on any customer-facing surface. */
export async function addOrderNote(orderId: string, body: string) {
  const user = await requirePermission("orders");
  if (!body.trim()) return;

  const db = await getDb();
  await db.insert(orderNote).values({ orderId, body: body.trim(), author: user.email });
  revalidatePath(`/admin/orders/${orderId}`);
}

import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { pieceImage } from "@/lib/db/schema";

/**
 * The photographs on a piece, as an ordered list.
 *
 * Order is the whole meaning here: position 0 is the primary photograph — the
 * one on cards, in the bag, in search results and at the top of the product
 * page — and the rest follow in the gallery. Every change goes through this
 * module so positions stay a gapless 0…n-1 and exactly one image is primary.
 */

/** Enough for every angle; few enough that the gallery stays a gallery. */
export const MAX_IMAGES_PER_PIECE = 12;
export const MAX_ALT_LENGTH = 200;

type Db = Awaited<ReturnType<typeof getDb>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function ordered(tx: Tx | Db, pieceId: string) {
  return tx
    .select({ id: pieceImage.id, role: pieceImage.role })
    .from(pieceImage)
    .where(eq(pieceImage.pieceId, pieceId))
    .orderBy(asc(pieceImage.position), asc(pieceImage.id));
}

/** Rewrite positions to match `ids`, and make the first one the primary. */
async function applyOrder(
  tx: Tx,
  rows: { id: string; role: string }[],
) {
  for (const [position, row] of rows.entries()) {
    const role =
      position === 0 ? "primary" : row.role === "primary" ? "detail" : row.role;
    await tx
      .update(pieceImage)
      .set({ position, role: role as "primary" | "detail" | "onbody" | "scale" })
      .where(eq(pieceImage.id, row.id));
  }
}

export async function countPieceImages(pieceId: string): Promise<number> {
  const db = await getDb();
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(pieceImage)
    .where(eq(pieceImage.pieceId, pieceId));
  return row?.n ?? 0;
}

export type AddImageResult =
  | { ok: true; id: string; position: number }
  | { ok: false; reason: "full" };

/** Append a stored photograph to the end of a piece's gallery. */
export async function addPieceImage(
  pieceId: string,
  image: { url: string; alt: string; width: number; height: number },
): Promise<AddImageResult> {
  const db = await getDb();

  return db.transaction(async (tx): Promise<AddImageResult> => {
    const existing = await ordered(tx, pieceId);
    if (existing.length >= MAX_IMAGES_PER_PIECE) return { ok: false, reason: "full" };

    const position = existing.length;
    const [row] = await tx
      .insert(pieceImage)
      .values({
        pieceId,
        url: image.url,
        alt: image.alt.slice(0, MAX_ALT_LENGTH),
        width: image.width,
        height: image.height,
        position,
        role: position === 0 ? "primary" : "detail",
      })
      .returning({ id: pieceImage.id });

    return { ok: true, id: row!.id, position };
  });
}

/**
 * Remove a photograph from a piece.
 *
 * Returns its URL and whether any other row still points at the same file —
 * the stored file is named after its contents, so one upload can legitimately
 * be on two pieces, and it must only be deleted when the last one lets go.
 */
export async function removePieceImage(
  imageId: string,
): Promise<{ pieceId: string; url: string; fileStillUsed: boolean } | null> {
  const db = await getDb();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(pieceImage)
      .where(eq(pieceImage.id, imageId))
      .returning({ pieceId: pieceImage.pieceId, url: pieceImage.url });
    if (!row) return null;

    await applyOrder(tx, await ordered(tx, row.pieceId));

    const [others] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(pieceImage)
      .where(eq(pieceImage.url, row.url));

    return { ...row, fileStillUsed: (others?.n ?? 0) > 0 };
  });
}

/** Move a photograph one place earlier or later, or straight to the front. */
export async function movePieceImage(
  imageId: string,
  to: "first" | "earlier" | "later",
): Promise<{ pieceId: string } | null> {
  const db = await getDb();

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ pieceId: pieceImage.pieceId })
      .from(pieceImage)
      .where(eq(pieceImage.id, imageId));
    if (!target) return null;

    const rows = await ordered(tx, target.pieceId);
    const from = rows.findIndex((r) => r.id === imageId);
    const dest =
      to === "first"
        ? 0
        : Math.min(rows.length - 1, Math.max(0, from + (to === "earlier" ? -1 : 1)));

    if (dest !== from) {
      const [moved] = rows.splice(from, 1);
      rows.splice(dest, 0, moved!);
    }
    // Applied even when nothing moved: it also repairs positions left with
    // gaps or duplicates by anything that wrote to the table directly.
    await applyOrder(tx, rows);

    return { pieceId: target.pieceId };
  });
}

/** Alt text is required — an empty description is refused, not stored. */
export async function setPieceImageAlt(
  imageId: string,
  alt: string,
): Promise<{ pieceId: string } | null> {
  const text = alt.trim().slice(0, MAX_ALT_LENGTH);
  if (!text) return null;

  const db = await getDb();
  const [row] = await db
    .update(pieceImage)
    .set({ alt: text })
    .where(eq(pieceImage.id, imageId))
    .returning({ pieceId: pieceImage.pieceId });

  return row ?? null;
}

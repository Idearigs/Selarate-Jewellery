"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  movePieceImage,
  removePieceImage,
  setPieceImageAlt,
} from "@/lib/piece-images";
import { deleteImage } from "@/lib/storage";

/**
 * Changes to photographs that are already uploaded. The upload itself is a
 * route handler (app/api/admin/pieces/[id]/images) because of its size.
 */

export type ImageActionResult = { error?: string };

const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

/** The storefront pages that show a piece's photographs. */
async function refresh(pieceId: string) {
  const db = await getDb();
  const row = await db.query.piece.findFirst({
    where: (t, { eq }) => eq(t.id, pieceId),
    columns: { slug: true },
  });
  if (row) revalidatePath(`/piece/${row.slug}`);
  revalidatePath("/collection");
  revalidatePath("/");
}

export async function removeImage(imageId: string): Promise<ImageActionResult> {
  await requirePermission("pieces");
  if (!isId(imageId)) return { error: "That photograph no longer exists." };

  const removed = await removePieceImage(imageId);
  if (!removed) return { error: "That photograph no longer exists." };

  if (!removed.fileStillUsed) await deleteImage(removed.url);
  await refresh(removed.pieceId);
  return {};
}

export async function moveImage(
  imageId: string,
  to: "first" | "earlier" | "later",
): Promise<ImageActionResult> {
  await requirePermission("pieces");
  if (!isId(imageId) || !["first", "earlier", "later"].includes(to)) {
    return { error: "That photograph no longer exists." };
  }

  const moved = await movePieceImage(imageId, to);
  if (!moved) return { error: "That photograph no longer exists." };

  await refresh(moved.pieceId);
  return {};
}

export async function describeImage(
  imageId: string,
  alt: string,
): Promise<ImageActionResult> {
  await requirePermission("pieces");
  if (!isId(imageId)) return { error: "That photograph no longer exists." };
  if (!alt.trim()) {
    return { error: "A description is required. Say what the photograph shows." };
  }

  const saved = await setPieceImageAlt(imageId, alt);
  if (!saved) return { error: "That photograph no longer exists." };

  await refresh(saved.pieceId);
  return {};
}

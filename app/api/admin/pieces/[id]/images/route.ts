import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getDb } from "@/lib/db";
import { ImageError, prepareImage } from "@/lib/images";
import {
  MAX_IMAGES_PER_PIECE,
  addPieceImage,
  countPieceImages,
} from "@/lib/piece-images";
import { StorageNotConfigured, putImage } from "@/lib/storage";

/**
 * Upload one photograph to a piece.
 *
 * A route handler rather than a server action because server actions cap the
 * request body at 1 MB, and a photograph straight off a camera is ten or
 * twenty times that. One file per request: the editor sends them in turn, so
 * a batch reports progress, and one bad file does not lose the rest.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Larger than any sensible camera JPEG; small enough to hold in memory. */
const MAX_BYTES = 25 * 1024 * 1024;

const fail = (status: number, error: string) =>
  NextResponse.json({ error }, { status });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // The session cookie is SameSite=Lax, so another site cannot send it with a
  // POST — but this is a state-changing endpoint outside the server-action
  // Origin check, so it makes the same check itself rather than rest on one
  // layer.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return fail(403, "Cross-site request refused.");
  }

  const user = await getSessionUser();
  if (!user) return fail(401, "Not signed in.");
  if (!can(user.role, "pieces")) return fail(403, "Your role cannot edit pieces.");

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(404, "No such piece.");

  const db = await getDb();
  const piece = await db.query.piece.findFirst({
    where: (t, { eq }) => eq(t.id, id),
    columns: { id: true, slug: true, name: true, materialLine: true },
  });
  if (!piece) return fail(404, "No such piece.");

  // Checked before reading the body, so a full gallery costs nothing to refuse.
  if ((await countPieceImages(piece.id)) >= MAX_IMAGES_PER_PIECE) {
    return fail(
      409,
      `A piece holds up to ${MAX_IMAGES_PER_PIECE} photographs. Remove one first.`,
    );
  }

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES + 64 * 1024) {
    return fail(413, "That file is over 25 MB. Export a smaller copy.");
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail(400, "No file was sent.");
  if (file.size > MAX_BYTES) {
    return fail(413, "That file is over 25 MB. Export a smaller copy.");
  }

  let prepared;
  try {
    prepared = await prepareImage(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof ImageError) return fail(422, error.message);
    throw error;
  }

  let url: string;
  try {
    url = await putImage(prepared.fileName, prepared.data, prepared.contentType);
  } catch (error) {
    if (error instanceof StorageNotConfigured) return fail(503, error.message);
    console.error("[upload] storage failed", error);
    return fail(502, "The photo store could not be reached. Try again.");
  }

  // A description to start from, never an empty one: alt text is required, and
  // "the piece and what it is made of" is true of every photograph of it. The
  // editor asks for something more specific for the detail shots.
  const added = await addPieceImage(piece.id, {
    url,
    alt: `${piece.name}, ${piece.materialLine}`,
    width: prepared.width,
    height: prepared.height,
  });

  if (!added.ok) {
    return fail(
      409,
      `A piece holds up to ${MAX_IMAGES_PER_PIECE} photographs. Remove one first.`,
    );
  }

  revalidatePath(`/piece/${piece.slug}`);
  revalidatePath("/collection");
  revalidatePath("/");

  return NextResponse.json({ ok: true, id: added.id, url, position: added.position });
}

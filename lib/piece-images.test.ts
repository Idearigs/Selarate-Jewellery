import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { asc, eq } from "drizzle-orm";
import * as schema from "./db/schema";
import { piece, pieceImage } from "./db/schema";

/**
 * Gallery ordering. Position 0 is the photograph the whole storefront uses for
 * a piece, so the invariant under test is always the same: positions are a
 * gapless 0…n-1 and exactly the first image is primary.
 */

let db: ReturnType<typeof drizzle<typeof schema>>;
let images: typeof import("./piece-images");
let pieceId: string;

const state = async (id = pieceId) =>
  (
    await db
      .select({ url: pieceImage.url, position: pieceImage.position, role: pieceImage.role })
      .from(pieceImage)
      .where(eq(pieceImage.pieceId, id))
      .orderBy(asc(pieceImage.position))
  ).map((r) => `${r.position}:${r.url}:${r.role}`);

const add = (url: string, id = pieceId) =>
  images.addPieceImage(id, { url, alt: "A photograph", width: 1200, height: 1500 });

const newPiece = async (slug: string) => {
  const [row] = await db
    .insert(piece)
    .values({
      slug,
      reference: slug.toUpperCase(),
      name: slug,
      category: "ooak",
      availability: "unique",
      priceCents: 100_00,
      materialLine: "Gold",
      filterTag: "Rings",
    })
    .returning({ id: piece.id });
  return row!.id;
};

beforeAll(async () => {
  db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  (globalThis as Record<string, unknown>).__db = db;
  images = await import("./piece-images");
});

beforeEach(async () => {
  await db.delete(pieceImage);
  await db.delete(piece);
  pieceId = await newPiece("gallery-test");
});

describe("addPieceImage", () => {
  it("makes the first photograph primary and appends the rest in order", async () => {
    await add("a");
    await add("b");
    await add("c");
    expect(await state()).toEqual(["0:a:primary", "1:b:detail", "2:c:detail"]);
  });

  it("refuses a thirteenth photograph", async () => {
    for (let i = 0; i < images.MAX_IMAGES_PER_PIECE; i++) await add(`p${i}`);
    expect(await add("one-too-many")).toEqual({ ok: false, reason: "full" });
    expect(await images.countPieceImages(pieceId)).toBe(images.MAX_IMAGES_PER_PIECE);
  });
});

describe("movePieceImage", () => {
  const idOf = async (url: string) =>
    (await db.select().from(pieceImage).where(eq(pieceImage.url, url)))[0]!.id;

  beforeEach(async () => {
    await add("a");
    await add("b");
    await add("c");
  });

  it("moves a photograph to the front and hands it the primary role", async () => {
    await images.movePieceImage(await idOf("c"), "first");
    expect(await state()).toEqual(["0:c:primary", "1:a:detail", "2:b:detail"]);
  });

  it("moves one place at a time", async () => {
    await images.movePieceImage(await idOf("a"), "later");
    expect(await state()).toEqual(["0:b:primary", "1:a:detail", "2:c:detail"]);

    await images.movePieceImage(await idOf("c"), "earlier");
    expect(await state()).toEqual(["0:b:primary", "1:c:detail", "2:a:detail"]);
  });

  it("does nothing at either end", async () => {
    await images.movePieceImage(await idOf("a"), "earlier");
    await images.movePieceImage(await idOf("c"), "later");
    expect(await state()).toEqual(["0:a:primary", "1:b:detail", "2:c:detail"]);
  });

  it("repairs positions written with gaps or duplicates", async () => {
    // The seed and older rows were inserted directly, not through this module.
    await db.update(pieceImage).set({ position: 7 }).where(eq(pieceImage.url, "b"));
    await db.update(pieceImage).set({ position: 7 }).where(eq(pieceImage.url, "c"));

    await images.movePieceImage(await idOf("a"), "earlier");
    expect((await state()).map((s) => s.split(":")[0])).toEqual(["0", "1", "2"]);
  });
});

describe("removePieceImage", () => {
  it("closes the gap and promotes the next photograph when the primary goes", async () => {
    await add("a");
    await add("b");
    await add("c");
    const [first] = await db.select().from(pieceImage).where(eq(pieceImage.url, "a"));

    const removed = await images.removePieceImage(first!.id);
    expect(removed).toMatchObject({ url: "a", fileStillUsed: false });
    expect(await state()).toEqual(["0:b:primary", "1:c:detail"]);
  });

  it("reports the file as still in use when another piece shows the same one", async () => {
    const other = await newPiece("second-piece");
    await add("shared");
    await add("shared", other);
    const [mine] = await db.select().from(pieceImage).where(eq(pieceImage.pieceId, pieceId));

    expect((await images.removePieceImage(mine!.id))?.fileStillUsed).toBe(true);
    // The other piece's gallery is untouched.
    expect(await state(other)).toEqual(["0:shared:primary"]);
  });

  it("answers null for a photograph that is already gone", async () => {
    expect(
      await images.removePieceImage("00000000-0000-4000-8000-000000000000"),
    ).toBeNull();
  });
});

describe("setPieceImageAlt", () => {
  it("saves a description and refuses an empty one", async () => {
    await add("a");
    const [row] = await db.select().from(pieceImage);

    expect(await images.setPieceImageAlt(row!.id, "   ")).toBeNull();
    await images.setPieceImageAlt(row!.id, "  The ring from the side, showing the seamless band. ");

    const [after] = await db.select().from(pieceImage);
    expect(after!.alt).toBe("The ring from the side, showing the seamless band.");
  });
});

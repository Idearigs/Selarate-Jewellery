import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../lib/db/schema";
import {
  cart,
  cartItem,
  hold,
  piece,
  rateLimitBucket,
  session,
  user,
  visitorSession,
} from "../lib/db/schema";

/**
 * Housekeeping deletes rows, so the tests are about what it must NOT delete.
 */

let db: ReturnType<typeof drizzle<typeof schema>>;
let tasks: typeof import("./tasks");

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

beforeAll(async () => {
  db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  (globalThis as Record<string, unknown>).__db = db;
  tasks = await import("./tasks");
});

describe("hourly housekeeping", () => {
  it("removes only stale, empty bags and keeps any bag with a hold or an item", async () => {
    const [p] = await db
      .insert(piece)
      .values({
        slug: "worker-test",
        reference: "W-01",
        name: "Worker Test",
        category: "ooak",
        availability: "unique",
        priceCents: 100_00,
        materialLine: "Gold",
        filterTag: "Rings",
      })
      .returning({ id: piece.id });

    const old = { createdAt: daysAgo(60), updatedAt: daysAgo(60) };
    const [empty, withItem, withHold, fresh] = await db
      .insert(cart)
      .values([
        { token: "stale-empty", ...old },
        { token: "stale-with-item", ...old },
        { token: "stale-with-hold", ...old },
        { token: "fresh-empty" },
      ])
      .returning({ id: cart.id });

    await db
      .insert(cartItem)
      .values({ cartId: withItem!.id, pieceId: p!.id, unitPriceCents: 100_00 });
    // A long-released hold: history, and still a reason to keep the bag.
    await db.insert(hold).values({
      cartId: withHold!.id,
      pieceId: p!.id,
      expiresAt: daysAgo(59),
      releasedAt: daysAgo(59),
    });

    await tasks.hourly();

    const left = (await db.select({ token: cart.token }).from(cart)).map((c) => c.token);
    expect(left.sort()).toEqual(["fresh-empty", "stale-with-hold", "stale-with-item"]);
    expect(await db.select().from(hold)).toHaveLength(1);
    void empty;
    void fresh;
  });

  it("removes expired sessions and old visitors, and keeps live ones", async () => {
    const [u] = await db
      .insert(user)
      .values({ email: "staff@example.com", role: "owner" })
      .returning({ id: user.id });

    await db.insert(session).values([
      { tokenHash: "expired", userId: u!.id, expiresAt: daysAgo(1) },
      { tokenHash: "live", userId: u!.id, expiresAt: daysAgo(-1) },
    ]);
    await db.insert(visitorSession).values([
      { visitorKey: "old", entryPath: "/", currentPath: "/", lastSeenAt: daysAgo(120) },
      { visitorKey: "recent", entryPath: "/", currentPath: "/", lastSeenAt: daysAgo(2) },
    ]);

    await tasks.hourly();

    expect((await db.select().from(session)).map((s) => s.tokenHash)).toEqual(["live"]);
    expect((await db.select().from(visitorSession)).map((v) => v.visitorKey)).toEqual([
      "recent",
    ]);
  });
});

describe("frequent housekeeping", () => {
  it("releases expired holds and clears finished rate-limit windows", async () => {
    const [c] = await db.insert(cart).values({ token: "sweep" }).returning({ id: cart.id });
    const [p] = await db
      .insert(piece)
      .values({
        slug: "sweep-test",
        reference: "W-02",
        name: "Sweep Test",
        category: "ooak",
        availability: "unique",
        priceCents: 100_00,
        materialLine: "Gold",
        filterTag: "Rings",
      })
      .returning({ id: piece.id });
    await db.insert(hold).values({ cartId: c!.id, pieceId: p!.id, expiresAt: daysAgo(1) });
    await db.insert(rateLimitBucket).values([
      { key: "done", count: 3, resetAt: daysAgo(1) },
      { key: "running", count: 3, resetAt: daysAgo(-1) },
    ]);

    await tasks.frequent();

    const holds = await db.select().from(hold);
    expect(holds.every((h) => h.releasedAt !== null)).toBe(true);
    expect((await db.select().from(rateLimitBucket)).map((r) => r.key)).toEqual(["running"]);
  });
});

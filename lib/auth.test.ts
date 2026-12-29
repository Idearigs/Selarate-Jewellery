import { createHash } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import * as schema from "./db/schema";
import { session, user } from "./db/schema";

/**
 * Changing a staff password. The cases that matter are the ones where it must
 * refuse, and that it really does end the other sessions.
 */

const CURRENT_TOKEN = "this-device-token";
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "studio_session" ? { value: CURRENT_TOKEN } : undefined,
    set: () => {},
    delete: () => {},
  }),
  headers: async () => ({ get: () => null }),
}));

let db: ReturnType<typeof drizzle<typeof schema>>;
let auth: typeof import("./auth");
let userId: string;

const PASSWORD = "original-passphrase";

beforeAll(async () => {
  db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  (globalThis as Record<string, unknown>).__db = db;
  auth = await import("./auth");
});

beforeEach(async () => {
  await db.delete(session);
  await db.delete(user);

  const [row] = await db
    .insert(user)
    .values({
      email: "owner@example.com",
      role: "owner",
      passwordHash: await auth.hashPassword(PASSWORD),
    })
    .returning({ id: user.id });
  userId = row!.id;

  const expiresAt = new Date(Date.now() + 86_400_000);
  await db.insert(session).values([
    { tokenHash: hash(CURRENT_TOKEN), userId, expiresAt },
    { tokenHash: hash("a-lost-laptop"), userId, expiresAt },
  ]);
});

describe("changePassword", () => {
  it("refuses when the current password is wrong, and changes nothing", async () => {
    const result = await auth.changePassword(userId, "not-the-password", "a-new-passphrase");
    expect(result.ok).toBe(false);

    const [row] = await db.select().from(user).where(eq(user.id, userId));
    expect(await auth.verifyPassword(PASSWORD, row!.passwordHash!)).toBe(true);
    expect(await db.select().from(session)).toHaveLength(2);
  });

  it("sets the new password and retires the old one", async () => {
    expect((await auth.changePassword(userId, PASSWORD, "a-new-passphrase")).ok).toBe(true);

    const [row] = await db.select().from(user).where(eq(user.id, userId));
    expect(await auth.verifyPassword("a-new-passphrase", row!.passwordHash!)).toBe(true);
    expect(await auth.verifyPassword(PASSWORD, row!.passwordHash!)).toBe(false);
  });

  it("signs out every other device and keeps this one", async () => {
    await auth.changePassword(userId, PASSWORD, "a-new-passphrase");

    const left = await db.select().from(session);
    expect(left.map((s) => s.tokenHash)).toEqual([hash(CURRENT_TOKEN)]);
  });
});

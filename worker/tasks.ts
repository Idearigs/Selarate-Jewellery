import { and, eq, isNotNull, lt, notExists, or, sql } from "drizzle-orm";
import { getDb } from "../lib/db";
import {
  cart,
  cartItem,
  customerSession,
  hold,
  passwordReset,
  session,
  visitorSession,
} from "../lib/db/schema";
import { sweepExpiredHolds } from "../lib/holds";
import { pruneRateLimits } from "../lib/rate-limit";

/**
 * Housekeeping worker. `npm run worker`, and the `worker` service in
 * docker-compose, both pointed at this file before it existed.
 *
 * Nothing here is needed for correctness: holds expire lazily, expired
 * sessions fail their own lookups, and a rate-limit row past its window is
 * reset on the next hit. This is only about tables that otherwise grow for as
 * long as the site is up — every cookieless request to the visitor beacon
 * writes a row, and every rate-limited key leaves one behind.
 *
 * Safe to run alongside the web container, and safe to run twice: every step
 * is a single idempotent statement.
 */

const DAY = 86_400_000;

/** How long a visitor row is kept after they were last seen. */
const VISITOR_RETENTION_DAYS = 90;
/** How long an empty, abandoned bag is kept. Matches the bag cookie lifetime. */
const CART_RETENTION_DAYS = 30;

export async function frequent() {
  const slugs = await sweepExpiredHolds();
  if (slugs.length > 0) {
    console.log(`[worker] released expired holds on: ${slugs.join(", ")}`);
  }
  await pruneRateLimits();
}

export async function hourly() {
  const db = await getDb();
  const now = new Date();

  await db.delete(session).where(lt(session.expiresAt, now));
  await db.delete(customerSession).where(lt(customerSession.expiresAt, now));

  // Reset links that were used, or expired, more than a day ago. The day is so
  // "that link has already been used" can still be told apart from "that link
  // is not valid" for someone clicking an old email.
  const yesterday = new Date(now.getTime() - DAY);
  await db
    .delete(passwordReset)
    .where(
      or(
        lt(passwordReset.expiresAt, yesterday),
        and(isNotNull(passwordReset.usedAt), lt(passwordReset.usedAt, yesterday)),
      ),
    );

  await db
    .delete(visitorSession)
    .where(
      lt(visitorSession.lastSeenAt, new Date(now.getTime() - VISITOR_RETENTION_DAYS * DAY)),
    );

  // Bags that are empty and have never held a reservation. A bag with ANY hold
  // row is left alone, however old: deleting a cart cascades to its holds, and
  // a hold bound to an order is part of that order's history.
  await db.delete(cart).where(
    and(
      lt(cart.updatedAt, new Date(now.getTime() - CART_RETENTION_DAYS * DAY)),
      notExists(
        db.select({ one: sql`1` }).from(cartItem).where(eq(cartItem.cartId, cart.id)),
      ),
      notExists(db.select({ one: sql`1` }).from(hold).where(eq(hold.cartId, cart.id))),
    ),
  );
}

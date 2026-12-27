import { lt, sql } from "drizzle-orm";
import { getDb } from "../db";
import { rateLimits } from "../db/schema";
import { AppError } from "../errors";

/** Fixed-window counter in Postgres, so limits hold across several app instances. */
export async function rateLimit(key: string, limit: number, seconds: number) {
  const db = await getDb();
  const windowStart = new Date(Math.floor(Date.now() / (seconds * 1000)) * seconds * 1000);
  const [{ hits }] = await db.insert(rateLimits).values({ key, windowStart })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { hits: sql`${rateLimits.hits} + 1` } }).returning({ hits: rateLimits.hits });
  if (hits === 1) await db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(Date.now() - 864e5)));
  if (hits > limit) throw new AppError(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.");
}

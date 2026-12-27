import path from "node:path";
import { mkdirSync } from "node:fs";
import { and, eq, lt, sql } from "drizzle-orm";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "./schema";
import { env, isDemo } from "../env";

/** Both drivers expose the same query API, so one type covers embedded and hosted Postgres. */
export type Db = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

type Handle = { db: Db; listen: (channel: string, fn: (payload: string) => void) => Promise<unknown>; close: () => Promise<void> };

const MIGRATIONS = path.join(process.cwd(), "drizzle");

async function openEmbedded(dir: string): Promise<Handle> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  if (!dir.startsWith("memory://")) mkdirSync(path.dirname(path.resolve(dir)), { recursive: true });
  const client = await PGlite.create(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db, listen: (channel, fn) => client.listen(channel, fn), close: () => client.close() };
}

async function openRemote(url: string): Promise<Handle> {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const client = postgres(url, { max: 5, idle_timeout: 20, connect_timeout: 15, prepare: false });
  return {
    db: drizzle(client, { schema }) as unknown as Db,
    listen: (channel, fn) => client.listen(channel, fn),
    close: () => client.end(),
  };
}

async function open(): Promise<Handle> {
  const e = env();
  if (!e.DATABASE_URL && process.env.VERCEL) throw new Error("DATABASE_URL is not set. Vercel has no writable disk for the embedded database; add a Postgres connection string in the project's environment variables.");
  const handle = e.DATABASE_URL ? await openRemote(e.DATABASE_URL) : await openEmbedded(e.PGLITE_DIR ?? "./.data/pg");
  if (isDemo()) {
    const [{ n }] = await handle.db.select({ n: sql<number>`count(*)::int` }).from(schema.restaurants);
    if (n === 0) await (await import("./seed")).seedIfEmpty(handle.db);
    else await extendDemoOffers(handle.db);
  }
  return handle;
}

/** Demo databases live for days; keep "ends tonight" surplus offers from silently expiring. */
async function extendDemoOffers(db: Db) {
  const { endOfTodayIST } = await import("@/lib/format");
  await db.update(schema.surplusOffers).set({ endsAt: endOfTodayIST() })
    .where(and(eq(schema.surplusOffers.isActive, true), lt(schema.surplusOffers.endsAt, new Date())));
}

// One connection per process, surviving dev hot reloads.
const g = globalThis as typeof globalThis & { __foodflowDb?: Promise<Handle> };
export function dbHandle(): Promise<Handle> {
  g.__foodflowDb ??= open().catch((err) => {
    g.__foodflowDb = undefined;
    throw err;
  });
  return g.__foodflowDb;
}
export const getDb = async () => (await dbHandle()).db;
export async function closeDb() {
  const handle = await g.__foodflowDb;
  g.__foodflowDb = undefined;
  await handle?.close();
}
export { schema };

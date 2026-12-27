import { sql } from "drizzle-orm";
import { route } from "@/server/http";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";
export const GET = route(async () => {
  await (await getDb()).execute(sql`select 1`);
  return { ok: true };
});

/** npm run db:migrate | db:seed | db:reset | db:admin -- you@example.com. Stop the dev server first when using embedded Postgres. */
import path from "node:path";
import { closeDb, dbHandle } from "../src/server/db";
import { seed, wipe } from "../src/server/db/seed";

const command = process.argv[2];
for (const f of [".env.local", ".env.development"]) try { process.loadEnvFile(f); } catch { /* optional file */ }

if (process.env.DATABASE_URL && command === "migrate") {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await client.end();
} else if (command === "admin") {
  const { makeAdmin } = await import("../src/server/services/admin");
  await makeAdmin(process.argv[3] ?? "");
} else {
  if (command !== "migrate" && process.env.DEMO_MODE !== "true") throw new Error("Seeding replaces data and needs DEMO_MODE=true.");
  const { db } = await dbHandle(); // embedded mode migrates on open, and seeds when empty
  if (command === "reset") await wipe(db);
  if (command === "reset") await seed(db);
}
await closeDb();
console.log(`${command}: done`);

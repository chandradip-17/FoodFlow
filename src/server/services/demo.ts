import { eq } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../db/schema";
import { seed, wipe } from "../db/seed";
import { isDemo } from "../env";
import { conflict, notFound } from "../errors";
import { respondToOffer } from "./delivery";
import { transition } from "./orders";
import { DEMO_ACCOUNTS, type Role } from "@/lib/demo";
import { nextInLifecycle } from "@/lib/order-status";

/** Every demo capability passes through here. With DEMO_MODE off, none of them exist. */
export function requireDemo() { if (!isDemo()) throw notFound("That page"); }

export async function demoUser(role: Role, restaurantId?: string) {
  requireDemo();
  const db = await getDb();
  if (role === "restaurant" && restaurantId) {
    const [owner] = await db.select({ id: s.users.id, role: s.users.role, isDemo: s.users.isDemo }).from(s.restaurantStaff).innerJoin(s.users, eq(s.users.id, s.restaurantStaff.userId)).where(eq(s.restaurantStaff.restaurantId, restaurantId));
    if (!owner?.isDemo) throw notFound("That demo account");
    return owner;
  }
  const [user] = await db.select({ id: s.users.id, role: s.users.role, isDemo: s.users.isDemo }).from(s.users).where(eq(s.users.email, DEMO_ACCOUNTS[role].email));
  if (!user) throw notFound("That demo account");
  return user;
}
const g = globalThis as typeof globalThis & { __resetting?: Promise<void> };
export async function resetDemo() {
  requireDemo();
  // Two people pressing reset at once must share one reset.
  g.__resetting ??= (async () => { const db = await getDb(); await wipe(db); await seed(db); })().finally(() => { g.__resetting = undefined; });
  return g.__resetting;
}
/** Plays the next real step as whoever would do it. Recorded in the history as "simulator". */
export async function advanceOrder(orderId: string, customerId: string) {
  requireDemo();
  const db = await getDb();
  const [o] = await db.select().from(s.orders).where(eq(s.orders.id, orderId));
  if (!o || o.userId !== customerId) throw notFound("That order");
  const next = nextInLifecycle(o.status);
  if (!next || o.status === "pending_payment") throw conflict("done", "There is no next step to simulate.");
  if (next === "out_for_delivery" || next === "delivered") {
    const live = (await db.select().from(s.deliveryAssignments).where(eq(s.deliveryAssignments.orderId, orderId))).find((a) => ["offered", "accepted", "picked_up"].includes(a.status));
    if (!live) throw conflict("no_partner", "No delivery partner is online. Open the delivery portal and go online.");
    if (live.status === "offered") await respondToOffer(live.partnerId, live.id, true);
    await transition(orderId, next, { id: live.partnerId, role: "delivery", via: "simulator" });
  } else {
    const [staff] = await db.select().from(s.restaurantStaff).where(eq(s.restaurantStaff.restaurantId, o.restaurantId));
    await transition(orderId, next, { id: staff.userId, role: "restaurant", via: "simulator" });
  }
}

import { and, desc, eq, gte, inArray, notInArray, sql } from "drizzle-orm";
import { getDb, type Tx } from "../db";
import * as s from "../db/schema";
import { conflict, forbidden, notFound } from "../errors";
import { publish } from "../events";
import { notify } from "./notify";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { startOfDayIST } from "@/lib/format";
import { roadKm } from "@/lib/geo";
import { STATUS_LABEL } from "@/lib/order-status";

const LIVE = ["offered", "accepted", "picked_up"] as const;
const MAX_LOAD = 5;

/** Offers the order to the least busy online partner who has not already declined it. */
export async function assignPartner(tx: Tx, order: typeof s.orders.$inferSelect) {
  const tried = await tx.select().from(s.deliveryAssignments).where(eq(s.deliveryAssignments.orderId, order.id));
  if (tried.some((t) => !["declined", "cancelled"].includes(t.status))) return null;
  const load = sql<number>`(select count(*)::int from delivery_assignments a where a.partner_id = delivery_partners.user_id and a.status in ('offered','accepted','picked_up'))`;
  const [partner] = await tx.select({ id: s.deliveryPartners.userId, load }).from(s.deliveryPartners).innerJoin(s.users, eq(s.users.id, s.deliveryPartners.userId))
    .where(and(eq(s.deliveryPartners.isOnline, true), eq(s.users.status, "active"), sql`${load} < ${MAX_LOAD}`, tried.length ? notInArray(s.deliveryPartners.userId, tried.map((t) => t.partnerId)) : undefined))
    // In demo data the published rider account goes first, so a presenter always sees the offer.
    .orderBy(sql`(${s.users.isDemo} and ${s.users.email} = ${DEMO_ACCOUNTS.delivery.email}) desc`, load).limit(1);
  if (!partner) return null;
  const [r] = await tx.select().from(s.restaurants).where(eq(s.restaurants.id, order.restaurantId));
  const payout = 2500 + Math.round(roadKm(r, order.address)) * 500;
  await tx.insert(s.deliveryAssignments).values({ orderId: order.id, partnerId: partner.id, payout });
  await notify(tx, [partner.id], { title: "New delivery offer", body: `${r.name} to ${order.address.area}`, href: "/delivery/assignments" });
  await publish(tx, [`user:${partner.id}`], { type: "assignment", orderId: order.id });
  return partner.id;
}

/** Orders that found nobody earlier. Called when a partner comes online or an order becomes ready. */
export async function assignWaiting(tx: Tx) {
  const waiting = await tx.select().from(s.orders).where(and(inArray(s.orders.status, ["confirmed", "preparing", "ready"]),
    sql`not exists (select 1 from delivery_assignments a where a.order_id = ${s.orders.id} and a.status not in ('declined','cancelled'))`)).orderBy(s.orders.createdAt).limit(10);
  for (const o of waiting) await assignPartner(tx, o);
}

export async function respondToOffer(partnerId: string, assignmentId: string, accept: boolean) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(s.deliveryAssignments).where(eq(s.deliveryAssignments.id, assignmentId)).for("update");
    if (!a) throw notFound("That delivery");
    if (a.partnerId !== partnerId) throw forbidden();
    if (a.status !== "offered") throw conflict("not_offered", "This offer has already been answered.");
    await tx.update(s.deliveryAssignments).set({ status: accept ? "accepted" : "declined" }).where(eq(s.deliveryAssignments.id, a.id));
    const [order] = await tx.select().from(s.orders).where(eq(s.orders.id, a.orderId));
    if (!accept) await assignPartner(tx, order);
    await publish(tx, [`user:${order.userId}`, `user:${partnerId}`, `restaurant:${order.restaurantId}`, "admin"], { type: "assignment", orderId: order.id });
  });
}

export async function setOnline(partnerId: string, isOnline: boolean) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.update(s.deliveryPartners).set({ isOnline }).where(eq(s.deliveryPartners.userId, partnerId));
    if (isOnline) await assignWaiting(tx);
  });
}
export async function setPosition(partnerId: string, lat: number, lng: number) {
  const db = await getDb();
  await db.update(s.deliveryPartners).set({ lat, lng, locatedAt: new Date() }).where(eq(s.deliveryPartners.userId, partnerId));
  const live = await db.select({ userId: s.orders.userId, orderId: s.orders.id }).from(s.deliveryAssignments).innerJoin(s.orders, eq(s.orders.id, s.deliveryAssignments.orderId))
    .where(and(eq(s.deliveryAssignments.partnerId, partnerId), eq(s.deliveryAssignments.status, "picked_up")));
  for (const o of live) await publish(db, [`user:${o.userId}`], { type: "order", orderId: o.orderId });
}

export async function partnerDeliveries(partnerId: string, scope: "live" | "history") {
  const db = await getDb();
  const rows = await db.select({ a: s.deliveryAssignments, o: s.orders, r: s.restaurants, customer: s.profiles }).from(s.deliveryAssignments)
    .innerJoin(s.orders, eq(s.orders.id, s.deliveryAssignments.orderId)).innerJoin(s.restaurants, eq(s.restaurants.id, s.orders.restaurantId)).innerJoin(s.profiles, eq(s.profiles.userId, s.orders.userId))
    .where(and(eq(s.deliveryAssignments.partnerId, partnerId), scope === "live" ? inArray(s.deliveryAssignments.status, [...LIVE]) : eq(s.deliveryAssignments.status, "delivered")))
    .orderBy(desc(s.deliveryAssignments.createdAt)).limit(scope === "live" ? 20 : 30);
  const counts = rows.length ? await db.select({ id: s.orderItems.orderId, n: sql<number>`sum(${s.orderItems.quantity})::int` }).from(s.orderItems).where(inArray(s.orderItems.orderId, rows.map((r) => r.o.id))).groupBy(s.orderItems.orderId) : [];
  return rows.map(({ a, o, r, customer }) => {
    const accepted = a.status !== "offered";
    return {
      id: a.id, status: a.status, payout: a.payout, orderId: o.id, number: o.number, orderStatus: o.status, statusLabel: STATUS_LABEL[o.status], createdAt: a.createdAt, pickedUpAt: a.pickedUpAt, deliveredAt: a.deliveredAt, etaAt: o.etaAt,
      items: counts.find((c) => c.id === o.id)?.n ?? 0, km: Math.round(roadKm(r, o.address) * 10) / 10,
      pickup: { name: r.name, line: `${r.addressLine}, ${r.area}`, lat: r.lat, lng: r.lng },
      // Exact address and phone are revealed only after the partner accepts, and hidden again once delivered.
      drop: { area: o.address.area, line: accepted && scope === "live" ? `${o.address.line1}, ${o.address.area} ${o.address.pincode}` : null, landmark: accepted && scope === "live" ? o.address.landmark : null, lat: o.address.lat, lng: o.address.lng },
      customer: { name: customer.fullName.split(" ")[0], phone: accepted && scope === "live" ? customer.phone : null },
      collectCash: o.paymentMethod === "cod" && o.paymentStatus !== "paid" ? o.total : 0, contactless: o.contactless, note: o.deliveryNote,
    };
  });
}
export type PartnerDelivery = Awaited<ReturnType<typeof partnerDeliveries>>[number];

export async function partnerSummary(partnerId: string) {
  const db = await getDb();
  const [partner] = await db.select().from(s.deliveryPartners).where(eq(s.deliveryPartners.userId, partnerId));
  const since = async (d: Date) => (await db.select({ n: sql<number>`count(*)::int`, pay: sql<number>`coalesce(sum(${s.deliveryAssignments.payout}), 0)::int` }).from(s.deliveryAssignments)
    .where(and(eq(s.deliveryAssignments.partnerId, partnerId), eq(s.deliveryAssignments.status, "delivered"), gte(s.deliveryAssignments.deliveredAt, d))))[0];
  const [today, week] = [await since(startOfDayIST(0)), await since(startOfDayIST(-6))];
  return { partner, today, week };
}

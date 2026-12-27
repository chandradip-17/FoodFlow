import { and, asc, desc, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "../db";
import * as s from "../db/schema";
import { requireUser } from "../auth/session";
import { AppError, conflict, forbidden, notFound } from "../errors";
import { loadItems } from "./catalog";
import { endOfTodayIST, startOfDayIST } from "@/lib/format";
import type { itemPatchSchema, MenuItemInput, storefrontSchema, surplusSchema } from "@/lib/schemas";

/** The one restaurant this signed-in partner may manage. Every partner endpoint starts here. */
export async function requireRestaurant() {
  const user = await requireUser("restaurant");
  return { user, restaurant: await restaurantOf(user.id) };
}
export async function restaurantOf(userId: string) {
  const [row] = await (await getDb()).select({ r: s.restaurants }).from(s.restaurantStaff).innerJoin(s.restaurants, eq(s.restaurants.id, s.restaurantStaff.restaurantId)).where(eq(s.restaurantStaff.userId, userId)).limit(1);
  if (!row) throw forbidden();
  return row.r;
}

// ---------------------------------------------------------------- analytics
const IST = sql.raw(`at time zone 'Asia/Kolkata'`);
export type Range = 7 | 28;

export async function dashboard(restaurantId: string, days: Range) {
  const db = await getDb();
  const from = startOfDayIST(-(days - 1)), before = startOfDayIST(-(2 * days - 1));
  const mine = eq(s.orders.restaurantId, restaurantId);
  const sold = and(mine, eq(s.orders.status, "delivered"));
  const net = sql`(${s.orders.subtotal} - ${s.orders.discount})`;
  const totals = (a: Date, b?: Date) => db.select({ orders: sql<number>`count(*)::int`, revenue: sql<number>`coalesce(sum${net}, 0)::int` }).from(s.orders).where(and(sold, gte(s.orders.createdAt, a), b ? lt(s.orders.createdAt, b) : undefined));
  const [[now], [prev], [active], daily, topDishes, [first]] = await Promise.all([
    totals(from), totals(before, from),
    db.select({ n: sql<number>`count(*)::int` }).from(s.orders).where(and(mine, inArray(s.orders.status, ["placed", "confirmed", "preparing", "ready", "out_for_delivery"]))),
    db.select({ day: sql<string>`to_char(${s.orders.createdAt} ${IST}, 'YYYY-MM-DD')`, orders: sql<number>`count(*)::int`, revenue: sql<number>`coalesce(sum${net}, 0)::int` }).from(s.orders).where(and(sold, gte(s.orders.createdAt, from))).groupBy(sql`1`).orderBy(sql`1`),
    topSellers(restaurantId, from, 6),
    db.select({ at: sql<Date | null>`min(${s.orders.createdAt})`.mapWith(s.orders.createdAt) }).from(s.orders).where(sold),
  ]);
  // Growth is only meaningful if the restaurant was trading for the whole earlier period.
  const comparable = first?.at != null && first.at.getTime() < before.getTime() + 864e5;
  return { days, revenue: now.revenue, orders: now.orders, aov: now.orders ? Math.round(now.revenue / now.orders) : 0, active: active.n, previous: comparable ? prev : null, daily: fillDays(daily, days), topDishes };
}
function fillDays(rows: { day: string; orders: number; revenue: number }[], days: number) {
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(startOfDayIST(-(days - 1 - i)).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
    return rows.find((r) => r.day === day) ?? { day, orders: 0, revenue: 0 };
  });
}
async function topSellers(restaurantId: string, from: Date, limit: number) {
  const db = await getDb();
  return db.select({ name: s.orderItems.name, image: sql<string | null>`max(${s.orderItems.image})`, quantity: sql<number>`sum(${s.orderItems.quantity})::int`, revenue: sql<number>`sum(${s.orderItems.quantity} * ${s.orderItems.unitPrice})::int` })
    .from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId)).where(and(eq(s.orders.restaurantId, restaurantId), eq(s.orders.status, "delivered"), gte(s.orders.createdAt, from))).groupBy(s.orderItems.name).orderBy(desc(sql`3`), asc(s.orderItems.name)).limit(limit);
}

export async function demandInsights(restaurantId: string) {
  const db = await getDb();
  const from = startOfDayIST(-28), today = startOfDayIST(0);
  const sold = and(eq(s.orders.restaurantId, restaurantId), eq(s.orders.status, "delivered"), gte(s.orders.createdAt, from));
  const hour = sql<number>`extract(hour from ${s.orders.createdAt} ${IST})::int`;
  const dow = sql<number>`extract(dow from ${s.orders.createdAt} ${IST})::int`;
  const tomorrowDow = new Date(startOfDayIST(1).getTime() + 5.5 * 3600e3).getUTCDay();
  const past = and(sold, lt(s.orders.createdAt, today));
  const [hourly, categories, topDishes, sameDay, dishDemand, items, [span], surplus] = await Promise.all([
    db.select({ hour, orders: sql<number>`count(*)::int` }).from(s.orders).where(sold).groupBy(sql`1`).orderBy(sql`1`),
    db.select({ category: s.orderItems.category, revenue: sql<number>`sum(${s.orderItems.quantity} * ${s.orderItems.unitPrice})::int` }).from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId)).where(sold).groupBy(s.orderItems.category).orderBy(desc(sql`2`)),
    topSellers(restaurantId, from, 8),
    db.select({ hour, orders: sql<number>`count(*)::int` }).from(s.orders).where(and(past, eq(dow, tomorrowDow))).groupBy(sql`1`).orderBy(sql`1`),
    db.select({ id: s.orderItems.menuItemId, name: s.orderItems.name, quantity: sql<number>`sum(${s.orderItems.quantity})::int` }).from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId)).where(and(past, eq(dow, tomorrowDow), sql`${s.orderItems.menuItemId} is not null`)).groupBy(s.orderItems.menuItemId, s.orderItems.name).orderBy(desc(sql`3`)).limit(8),
    loadItems(eq(s.menuItems.restaurantId, restaurantId)),
    db.select({ weeks: sql<number>`count(distinct date_trunc('day', ${s.orders.createdAt} ${IST}))::int`, simulated: sql<number>`count(*) filter (where ${s.orders.isSimulated})::int`, n: sql<number>`count(*)::int` }).from(s.orders).where(and(past, eq(dow, tomorrowDow))),
    greenStats(eq(s.orders.restaurantId, restaurantId)),
  ]);
  const weeks = Math.max(1, span.weeks);
  const stock = new Map(items.map((i) => [i.id, i]));
  return {
    hourly, categories, topDishes, surplus,
    lowStock: items.filter((i) => i.stock <= i.lowStockAt).map((i) => ({ id: i.id, name: i.name, stock: i.stock, lowStockAt: i.lowStockAt })).sort((a, b) => a.stock - b.stock),
    /** Mean of the same weekday over the weeks we have. Simple on purpose: a partner can check it by hand. */
    forecast: {
      date: startOfDayIST(1), samples: span.weeks, simulated: span.simulated > 0, total: Math.round((span.n / weeks) * 10) / 10,
      hours: sameDay.map((h) => ({ hour: h.hour, orders: Math.round((h.orders / weeks) * 10) / 10 })),
      dishes: dishDemand.map((d) => { const expected = Math.max(1, Math.ceil(d.quantity / weeks)); const left = stock.get(d.id!)?.stock ?? 0; return { name: d.name, expected, stock: left, short: left < expected }; }),
    },
  };
}

/** Food-waste figures come from each restaurant's own portion weights. No carbon numbers are derived. */
export async function greenStats(scope?: SQL) {
  const db = await getDb();
  const [row] = await db.select({ portions: sql<number>`coalesce(sum(${s.orderItems.quantity}), 0)::int`, grams: sql<number>`coalesce(sum(${s.orderItems.quantity} * ${s.surplusOffers.portionGrams}), 0)::int`, customers: sql<number>`count(distinct ${s.orders.userId})::int`, simulated: sql<number>`count(*) filter (where ${s.orders.isSimulated})::int` })
    .from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId)).innerJoin(s.surplusOffers, eq(s.surplusOffers.id, s.orderItems.surplusOfferId)).where(and(eq(s.orders.status, "delivered"), scope));
  return row;
}
/** Three things a kitchen controls, scored out of 100. The page shows the working. */
export function greenScore(i: { sustainablePackaging: boolean; hasLiveOffers: boolean; portionsRescued: number }) {
  const parts = [{ label: "Sustainable packaging", points: i.sustainablePackaging ? 40 : 0, max: 40 }, { label: "Surplus meals on offer now", points: i.hasLiveOffers ? 30 : 0, max: 30 }, { label: "Portions rescued (30 = full marks)", points: Math.min(30, i.portionsRescued), max: 30 }];
  return { score: parts.reduce((a, p) => a + p.points, 0), parts };
}

// ---------------------------------------------------------------- menu
export async function menuForPartner(restaurantId: string) {
  const db = await getDb();
  const [categories, items] = await Promise.all([db.select({ id: s.menuCategories.id, name: s.menuCategories.name }).from(s.menuCategories).where(eq(s.menuCategories.restaurantId, restaurantId)).orderBy(asc(s.menuCategories.sort), asc(s.menuCategories.name)), loadItems(eq(s.menuItems.restaurantId, restaurantId))]);
  return { categories, items };
}
async function ownItem(restaurantId: string, itemId: string) {
  const [item] = await (await getDb()).select().from(s.menuItems).where(and(eq(s.menuItems.id, itemId), eq(s.menuItems.restaurantId, restaurantId), eq(s.menuItems.isArchived, false)));
  if (!item) throw notFound("That dish");
  return item;
}
export async function saveItem(restaurantId: string, input: MenuItemInput, itemId?: string) {
  const db = await getDb();
  const [category] = await db.select().from(s.menuCategories).where(and(eq(s.menuCategories.id, input.categoryId), eq(s.menuCategories.restaurantId, restaurantId)));
  if (!category) throw notFound("That category");
  if (itemId) await ownItem(restaurantId, itemId);
  const { groups, stock, ...fields } = input;
  return db.transaction(async (tx) => {
    const values = { ...fields, image: fields.image || null, restaurantId };
    const [item] = itemId ? await tx.update(s.menuItems).set(values).where(eq(s.menuItems.id, itemId)).returning() : await tx.insert(s.menuItems).values(values).returning();
    await tx.insert(s.inventory).values({ menuItemId: item.id, quantity: stock }).onConflictDoUpdate({ target: s.inventory.menuItemId, set: { quantity: stock } });
    // Options are replaced as a set. Past orders keep their own snapshot of what was chosen.
    await tx.delete(s.customizationGroups).where(eq(s.customizationGroups.menuItemId, item.id));
    for (const [sort, { options, ...g }] of groups.entries()) {
      const [group] = await tx.insert(s.customizationGroups).values({ ...g, menuItemId: item.id, sort }).returning();
      await tx.insert(s.customizationOptions).values(options.map((o, i) => ({ ...o, groupId: group.id, sort: i, isDefault: i < g.minSelect })));
    }
    return { id: item.id };
  });
}
export async function patchItem(restaurantId: string, itemId: string, p: z.infer<typeof itemPatchSchema>) {
  const db = await getDb();
  await ownItem(restaurantId, itemId);
  const item = { ...(p.isAvailable !== undefined && { isAvailable: p.isAvailable }), ...(p.price !== undefined && { price: p.price }) };
  const stock = { ...(p.stock !== undefined && { quantity: p.stock }), ...(p.lowStockAt !== undefined && { lowStockAt: p.lowStockAt }) };
  if (Object.keys(item).length) await db.update(s.menuItems).set(item).where(eq(s.menuItems.id, itemId));
  if (Object.keys(stock).length) await db.insert(s.inventory).values({ menuItemId: itemId, quantity: p.stock ?? 0, ...stock }).onConflictDoUpdate({ target: s.inventory.menuItemId, set: stock });
}
export async function archiveItem(restaurantId: string, itemId: string) {
  await ownItem(restaurantId, itemId);
  await (await getDb()).update(s.menuItems).set({ isArchived: true, isAvailable: false }).where(eq(s.menuItems.id, itemId));
}
export async function addCategory(restaurantId: string, name: string) {
  const [row] = await (await getDb()).insert(s.menuCategories).values({ restaurantId, name, sort: 99 }).onConflictDoNothing().returning({ id: s.menuCategories.id, name: s.menuCategories.name });
  if (!row) throw conflict("exists", "You already have a category with that name.");
  return row;
}
export async function renameCategory(restaurantId: string, id: string, name: string) {
  const [row] = await (await getDb()).update(s.menuCategories).set({ name }).where(and(eq(s.menuCategories.id, id), eq(s.menuCategories.restaurantId, restaurantId))).returning();
  if (!row) throw notFound("That category");
}
export async function removeCategory(restaurantId: string, id: string) {
  const db = await getDb();
  const [used] = await db.select({ n: sql<number>`count(*)::int` }).from(s.menuItems).where(eq(s.menuItems.categoryId, id));
  if (used.n) throw conflict("in_use", "Move or remove the dishes in this category first.");
  const gone = await db.delete(s.menuCategories).where(and(eq(s.menuCategories.id, id), eq(s.menuCategories.restaurantId, restaurantId))).returning();
  if (!gone.length) throw notFound("That category");
}

export async function createSurplus(restaurantId: string, i: z.infer<typeof surplusSchema>) {
  const db = await getDb();
  const item = await ownItem(restaurantId, i.menuItemId);
  if (i.price >= item.price) throw new AppError(400, "price", "A surplus price must be lower than the menu price.");
  await db.transaction(async (tx) => {
    await tx.update(s.surplusOffers).set({ isActive: false }).where(eq(s.surplusOffers.menuItemId, item.id));
    await tx.insert(s.surplusOffers).values({ menuItemId: item.id, price: i.price, quantityTotal: i.quantity, quantityLeft: i.quantity, portionGrams: i.portionGrams, endsAt: endOfTodayIST() });
  });
}
export async function endSurplus(restaurantId: string, offerId: string) {
  const db = await getDb();
  const [row] = await db.select({ id: s.surplusOffers.id }).from(s.surplusOffers).innerJoin(s.menuItems, eq(s.menuItems.id, s.surplusOffers.menuItemId)).where(and(eq(s.surplusOffers.id, offerId), eq(s.menuItems.restaurantId, restaurantId)));
  if (!row) throw notFound("That offer");
  await db.update(s.surplusOffers).set({ isActive: false }).where(eq(s.surplusOffers.id, offerId));
}
export const updateStorefront = async (restaurantId: string, p: z.infer<typeof storefrontSchema>) => { if (Object.keys(p).length) await (await getDb()).update(s.restaurants).set(p).where(eq(s.restaurants.id, restaurantId)); };

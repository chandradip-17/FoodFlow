import { and, asc, desc, eq, gte, ilike, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "../db";
import * as s from "../db/schema";
import { AppError, conflict, notFound } from "../errors";
import { greenStats } from "./partner";
import { startOfDayIST } from "@/lib/format";
import type { adminRestaurantSchema, couponSchema } from "@/lib/schemas";

const IST = sql.raw(`at time zone 'Asia/Kolkata'`);
const net = sql`(${s.orders.subtotal} - ${s.orders.discount})`;
const commission = sql`round((${s.orders.subtotal} - ${s.orders.discount}) * ${s.orders.commissionBps} / 10000.0)`;
const delivered = eq(s.orders.status, "delivered");

export async function platformOverview(days: 7 | 28) {
  const db = await getDb();
  const from = startOfDayIST(-(days - 1));
  const inRange = gte(s.orders.createdAt, from);
  const [[sums], [live], [people], [pending], daily, restaurants, feedback, statuses, green] = await Promise.all([
    db.select({ orders: sql<number>`count(*)::int`, gmv: sql<number>`coalesce(sum(${s.orders.total}), 0)::int`, sales: sql<number>`coalesce(sum${net}, 0)::int`, commission: sql<number>`coalesce(sum(${commission}), 0)::int` }).from(s.orders).where(and(delivered, inRange)),
    db.select({ n: sql<number>`count(*)::int` }).from(s.orders).where(sql`${s.orders.status} in ('placed','confirmed','preparing','ready','out_for_delivery')`),
    db.select({ customers: sql<number>`count(*) filter (where role = 'customer')::int`, riders: sql<number>`count(*) filter (where role = 'delivery')::int` }).from(s.users),
    db.select({ n: sql<number>`count(*)::int` }).from(s.restaurants).where(eq(s.restaurants.status, "pending")),
    db.select({ day: sql<string>`to_char(${s.orders.createdAt} ${IST}, 'YYYY-MM-DD')`, gmv: sql<number>`sum(${s.orders.total})::int`, commission: sql<number>`sum(${commission})::int` }).from(s.orders).where(and(delivered, inRange)).groupBy(sql`1`).orderBy(sql`1`),
    db.select({ id: s.restaurants.id, name: s.restaurants.name, slug: s.restaurants.slug, rating: s.restaurants.ratingAvg, orders: sql<number>`count(${s.orders.id}) filter (where ${delivered})::int`, sales: sql<number>`coalesce(sum${net} filter (where ${delivered}), 0)::int`, commission: sql<number>`coalesce(sum(${commission}) filter (where ${delivered}), 0)::int`, cancelled: sql<number>`count(${s.orders.id}) filter (where ${s.orders.status} in ('cancelled','rejected'))::int` })
      .from(s.restaurants).leftJoin(s.orders, and(eq(s.orders.restaurantId, s.restaurants.id), inRange)).where(eq(s.restaurants.status, "approved")).groupBy(s.restaurants.id).orderBy(desc(sql`6`)),
    db.select({ id: s.reviews.id, rating: s.reviews.rating, comment: s.reviews.comment, createdAt: s.reviews.createdAt, restaurant: s.restaurants.name, customer: s.profiles.fullName }).from(s.reviews).innerJoin(s.restaurants, eq(s.restaurants.id, s.reviews.restaurantId)).innerJoin(s.profiles, eq(s.profiles.userId, s.reviews.userId)).where(sql`${s.reviews.comment} is not null`).orderBy(desc(s.reviews.createdAt)).limit(6),
    db.select({ status: s.orders.status, n: sql<number>`count(*)::int` }).from(s.orders).where(inRange).groupBy(s.orders.status),
    greenStats(),
  ]);
  const byDay = new Map(daily.map((d) => [d.day, d]));
  return {
    days, ...sums, live: live.n, ...people, pending: pending.n, restaurants, feedback, statuses, green,
    daily: Array.from({ length: days }, (_, i) => { const day = new Date(startOfDayIST(-(days - 1 - i)).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10); return byDay.get(day) ?? { day, gmv: 0, commission: 0 }; }),
  };
}

export async function listUsers(f: { q?: string; role?: string; page?: number }) {
  const db = await getDb();
  const size = 15, page = Math.max(1, f.page ?? 1);
  const where = and(f.q ? or(ilike(s.profiles.fullName, `%${f.q}%`), ilike(s.users.email, `%${f.q}%`)) : undefined, f.role ? eq(s.users.role, f.role) : undefined);
  const [rows, [{ n }]] = await Promise.all([
    db.select({ id: s.users.id, name: s.profiles.fullName, email: s.users.email, role: s.users.role, status: s.users.status, isDemo: s.users.isDemo, createdAt: s.users.createdAt, orders: sql<number>`(select count(*)::int from orders o where o.user_id = users.id)` }).from(s.users).innerJoin(s.profiles, eq(s.profiles.userId, s.users.id)).where(where).orderBy(asc(s.profiles.fullName)).limit(size).offset((page - 1) * size),
    db.select({ n: sql<number>`count(*)::int` }).from(s.users).innerJoin(s.profiles, eq(s.profiles.userId, s.users.id)).where(where),
  ]);
  return { rows, total: n, page, pages: Math.max(1, Math.ceil(n / size)) };
}
export async function setUserStatus(adminId: string, userId: string, status: "active" | "suspended") {
  if (adminId === userId) throw new AppError(400, "self", "You cannot suspend your own account.");
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [row] = await tx.update(s.users).set({ status }).where(eq(s.users.id, userId)).returning();
    if (!row) throw notFound("That user");
    if (status === "suspended") await tx.delete(s.sessions).where(eq(s.sessions.userId, userId));
  });
}
export async function listAllRestaurants(f: { q?: string; status?: string }) {
  const db = await getDb();
  return db.select({ id: s.restaurants.id, slug: s.restaurants.slug, name: s.restaurants.name, area: s.restaurants.area, cuisines: s.restaurants.cuisines, status: s.restaurants.status, commissionBps: s.restaurants.commissionBps, rating: s.restaurants.ratingAvg, isOpen: s.restaurants.isOpen, createdAt: s.restaurants.createdAt, items: sql<number>`(select count(*)::int from menu_items m where m.restaurant_id = restaurants.id and not m.is_archived)`, owner: s.profiles.fullName })
    .from(s.restaurants).leftJoin(s.restaurantStaff, eq(s.restaurantStaff.restaurantId, s.restaurants.id)).leftJoin(s.profiles, eq(s.profiles.userId, s.restaurantStaff.userId))
    .where(and(f.q ? or(ilike(s.restaurants.name, `%${f.q}%`), ilike(s.restaurants.area, `%${f.q}%`)) : undefined, f.status ? sql`${s.restaurants.status}::text = ${f.status}` : undefined)).orderBy(sql`(${s.restaurants.status} = 'pending') desc`, asc(s.restaurants.name)).limit(100);
}
export async function updateRestaurant(id: string, p: z.infer<typeof adminRestaurantSchema>) {
  if (!Object.keys(p).length) return;
  const [row] = await (await getDb()).update(s.restaurants).set(p).where(eq(s.restaurants.id, id)).returning();
  if (!row) throw notFound("That restaurant");
}
export const listCoupons = async () => (await getDb()).select().from(s.coupons).orderBy(desc(s.coupons.isActive), asc(s.coupons.code));
export async function createCoupon(i: z.infer<typeof couponSchema>) {
  const [row] = await (await getDb()).insert(s.coupons).values({ ...i, maxDiscount: i.maxDiscount ?? null, usageLimit: i.usageLimit ?? null, perUserLimit: i.perUserLimit ?? null }).onConflictDoNothing().returning();
  if (!row) throw conflict("exists", "A coupon with this code already exists.");
}
export async function setCouponActive(id: string, isActive: boolean) {
  const [row] = await (await getDb()).update(s.coupons).set({ isActive }).where(eq(s.coupons.id, id)).returning();
  if (!row) throw notFound("That coupon");
}

/** Used by `npm run db:admin` only. There is deliberately no public route that creates an administrator. */
export async function makeAdmin(email: string) {
  const db = await getDb();
  const [user] = await db.update(s.users).set({ role: "admin" }).where(and(eq(s.users.email, email.trim().toLowerCase()), eq(s.users.role, "customer"))).returning({ id: s.users.id });
  if (!user) throw new Error(`No customer account uses ${email}. Sign up on the site first, then run this again.`);
  await db.delete(s.sessions).where(eq(s.sessions.userId, user.id));
  return user;
}

import { and, asc, desc, eq, gt, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "../db";
import * as s from "../db/schema";
import { notFound } from "../errors";
import { CATEGORIES } from "@/lib/catalog";
import { MAX_DELIVERY_KM, roadKm, travelMinutes, type Point } from "@/lib/geo";
import { deliveryFee } from "@/lib/pricing";

type Restaurant = typeof s.restaurants.$inferSelect;
export type RestaurantCard = Pick<Restaurant, "id" | "slug" | "name" | "description" | "cuisines" | "coverImage" | "area" | "priceLevel" | "isPureVeg" | "sustainablePackaging" | "isOpen" | "ratingAvg" | "ratingCount" | "freeDeliveryAbove" | "minOrder"> & {
  km: number; etaMinutes: number; fee: number; deliverable: boolean; surplusCount: number; ordersLast30: number;
};

export type RestaurantFilters = {
  q?: string; category?: string; diet?: "veg" | "non_veg" | "vegan"; price?: number; rating?: number; maxMinutes?: number;
  surplus?: boolean; free?: boolean; sort?: "popular" | "rating" | "price" | "time"; page?: number;
};
export const PAGE_SIZE = 12;

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;
const liveItem = and(eq(s.menuItems.isAvailable, true), eq(s.menuItems.isArchived, false));
const liveSurplus = () => and(eq(s.surplusOffers.isActive, true), gt(s.surplusOffers.quantityLeft, 0), gt(s.surplusOffers.endsAt, new Date()));

export function toCard(r: Restaurant, at: Point, extra: { surplusCount?: number; ordersLast30?: number } = {}): RestaurantCard {
  const km = roadKm(r, at);
  return {
    id: r.id, slug: r.slug, name: r.name, description: r.description, cuisines: r.cuisines, coverImage: r.coverImage, area: r.area, priceLevel: r.priceLevel,
    isPureVeg: r.isPureVeg, sustainablePackaging: r.sustainablePackaging, isOpen: r.isOpen, ratingAvg: r.ratingAvg, ratingCount: r.ratingCount,
    freeDeliveryAbove: r.freeDeliveryAbove, minOrder: r.minOrder,
    km: Math.round(km * 10) / 10, etaMinutes: r.prepMinutes + travelMinutes(km), fee: deliveryFee(r, km, 0), deliverable: km <= MAX_DELIVERY_KM,
    surplusCount: extra.surplusCount ?? 0, ordersLast30: extra.ordersLast30 ?? 0,
  };
}

export async function listRestaurants(f: RestaurantFilters, at: Point) {
  const db = await getDb();
  const where: (SQL | undefined)[] = [eq(s.restaurants.status, "approved")];
  const hasItem = (cond: SQL | undefined) => sql`exists (select 1 from ${s.menuItems} where ${s.menuItems.restaurantId} = ${s.restaurants.id} and ${and(liveItem, cond)})`;
  if (f.q) where.push(or(ilike(s.restaurants.name, like(f.q)), sql`array_to_string(${s.restaurants.cuisines}, ' ') ilike ${like(f.q)}`, hasItem(ilike(s.menuItems.name, like(f.q)))));
  const cat = CATEGORIES.find((c) => c.slug === f.category);
  if (cat) where.push(hasItem(inArray(s.menuItems.cuisine, [...cat.cuisines])));
  if (f.diet === "veg") where.push(eq(s.restaurants.isPureVeg, true));
  if (f.diet === "non_veg") where.push(hasItem(eq(s.menuItems.diet, "non_veg")));
  if (f.diet === "vegan") where.push(hasItem(eq(s.menuItems.isVegan, true)));
  if (f.price) where.push(eq(s.restaurants.priceLevel, f.price));
  if (f.rating) where.push(sql`${s.restaurants.ratingAvg} >= ${f.rating}`);
  if (f.surplus) where.push(sql`exists (select 1 from ${s.surplusOffers} join ${s.menuItems} on ${s.menuItems.id} = ${s.surplusOffers.menuItemId} where ${s.menuItems.restaurantId} = ${s.restaurants.id} and ${and(liveItem, liveSurplus())})`);

  const [rows, surplus, sales] = await Promise.all([
    db.select().from(s.restaurants).where(and(...where)),
    db.select({ id: s.menuItems.restaurantId, n: sql<number>`count(*)::int` }).from(s.surplusOffers).innerJoin(s.menuItems, eq(s.menuItems.id, s.surplusOffers.menuItemId)).where(and(liveItem, liveSurplus())).groupBy(s.menuItems.restaurantId),
    db.select({ id: s.orders.restaurantId, n: sql<number>`count(*)::int` }).from(s.orders).where(gt(s.orders.createdAt, sql`now() - interval '30 days'`)).groupBy(s.orders.restaurantId),
  ]);
  const surplusBy = new Map(surplus.map((x) => [x.id, x.n]));
  const salesBy = new Map(sales.map((x) => [x.id, x.n]));
  // Distance, ETA and fee depend on the customer, so these filters run after the indexed query.
  const cards = rows.map((r) => toCard(r, at, { surplusCount: surplusBy.get(r.id), ordersLast30: salesBy.get(r.id) }))
    .filter((c) => (!f.maxMinutes || c.etaMinutes <= f.maxMinutes) && (!f.free || c.fee === 0 || c.freeDeliveryAbove != null));
  const by = { popular: (c: RestaurantCard) => -c.ordersLast30, rating: (c: RestaurantCard) => -c.ratingAvg, price: (c: RestaurantCard) => c.priceLevel, time: (c: RestaurantCard) => c.etaMinutes }[f.sort ?? "popular"];
  cards.sort((a, b) => Number(b.isOpen && b.deliverable) - Number(a.isOpen && a.deliverable) || by(a) - by(b) || a.name.localeCompare(b.name));
  const page = Math.max(1, f.page ?? 1);
  return { restaurants: cards.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: cards.length, page, pages: Math.max(1, Math.ceil(cards.length / PAGE_SIZE)) };
}

export type MenuOption = { id: string; name: string; priceDelta: number; isDefault: boolean };
export type MenuGroup = { id: string; name: string; kind: "portion" | "spice" | "addon" | "prep"; minSelect: number; maxSelect: number; options: MenuOption[] };
export type MenuItem = Omit<typeof s.menuItems.$inferSelect, "createdAt" | "updatedAt"> & {
  stock: number; lowStockAt: number; groups: MenuGroup[]; surplus: { id: string; price: number; left: number; endsAt: Date } | null;
};

/** Items with stock, customisation and live surplus offer, in two extra queries however many items. */
export async function loadItems(where: SQL | undefined, limit?: number, order: SQL[] = [asc(s.menuItems.createdAt)]): Promise<MenuItem[]> {
  const db = await getDb();
  const base = db.select({ item: s.menuItems, stock: s.inventory.quantity, lowStockAt: s.inventory.lowStockAt }).from(s.menuItems)
    .leftJoin(s.inventory, eq(s.inventory.menuItemId, s.menuItems.id)).where(and(eq(s.menuItems.isArchived, false), where)).orderBy(...order);
  const rows = await (limit ? base.limit(limit) : base);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.item.id);
  const [groupRows, offers] = await Promise.all([
    db.select({ g: s.customizationGroups, o: s.customizationOptions }).from(s.customizationGroups).innerJoin(s.customizationOptions, eq(s.customizationOptions.groupId, s.customizationGroups.id))
      .where(inArray(s.customizationGroups.menuItemId, ids)).orderBy(asc(s.customizationGroups.sort), asc(s.customizationOptions.sort)),
    db.select().from(s.surplusOffers).where(and(inArray(s.surplusOffers.menuItemId, ids), liveSurplus())),
  ]);
  const groups = new Map<string, MenuGroup[]>();
  for (const { g, o } of groupRows) {
    const list = groups.get(g.menuItemId) ?? groups.set(g.menuItemId, []).get(g.menuItemId)!;
    let group = list.find((x) => x.id === g.id);
    if (!group) list.push((group = { id: g.id, name: g.name, kind: g.kind, minSelect: g.minSelect, maxSelect: g.maxSelect, options: [] }));
    group.options.push({ id: o.id, name: o.name, priceDelta: o.priceDelta, isDefault: o.isDefault });
  }
  return rows.map(({ item, stock, lowStockAt }) => {
    const { createdAt: _c, updatedAt: _u, ...rest } = item;
    const offer = offers.find((o) => o.menuItemId === item.id);
    return { ...rest, stock: stock ?? 0, lowStockAt: lowStockAt ?? 0, groups: groups.get(item.id) ?? [], surplus: offer ? { id: offer.id, price: offer.price, left: offer.quantityLeft, endsAt: offer.endsAt } : null };
  });
}

const isUuid = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

export async function getRestaurantPage(idOrSlug: string, at: Point) {
  const db = await getDb();
  const [r] = await db.select().from(s.restaurants).where(and(isUuid(idOrSlug) ? eq(s.restaurants.id, idOrSlug) : eq(s.restaurants.slug, idOrSlug), eq(s.restaurants.status, "approved")));
  if (!r) throw notFound("That restaurant");
  const [categories, items, reviews] = await Promise.all([
    db.select().from(s.menuCategories).where(eq(s.menuCategories.restaurantId, r.id)).orderBy(asc(s.menuCategories.sort), asc(s.menuCategories.name)),
    loadItems(eq(s.menuItems.restaurantId, r.id)),
    db.select({ id: s.reviews.id, rating: s.reviews.rating, comment: s.reviews.comment, createdAt: s.reviews.createdAt, name: s.profiles.fullName }).from(s.reviews)
      .innerJoin(s.profiles, eq(s.profiles.userId, s.reviews.userId)).where(and(eq(s.reviews.restaurantId, r.id), sql`${s.reviews.comment} is not null`)).orderBy(desc(s.reviews.createdAt)).limit(12),
  ]);
  return {
    restaurant: { ...toCard(r, at, { surplusCount: items.filter((i) => i.surplus).length }), addressLine: r.addressLine },
    categories: categories.map((c) => ({ id: c.id, name: c.name, items: items.filter((i) => i.categoryId === c.id) })).filter((c) => c.items.length),
    // First name and initial only: reviews are public.
    reviews: reviews.map((x) => ({ ...x, name: x.name.replace(/^(\S+)\s+(\S).*$/, "$1 $2.") })),
  };
}

export type DishCard = MenuItem & { restaurantName: string; restaurantSlug: string; restaurantOpen: boolean };
async function withRestaurant(items: MenuItem[]): Promise<DishCard[]> {
  if (!items.length) return [];
  const db = await getDb();
  const rs = await db.select({ id: s.restaurants.id, name: s.restaurants.name, slug: s.restaurants.slug, isOpen: s.restaurants.isOpen }).from(s.restaurants).where(inArray(s.restaurants.id, [...new Set(items.map((i) => i.restaurantId))]));
  const by = new Map(rs.map((r) => [r.id, r]));
  return items.map((i) => ({ ...i, restaurantName: by.get(i.restaurantId)!.name, restaurantSlug: by.get(i.restaurantId)!.slug, restaurantOpen: by.get(i.restaurantId)!.isOpen }));
}
const fromApproved = sql`${s.menuItems.restaurantId} in (select id from restaurants where status = 'approved')`;

export async function searchDishes(q: string, f: { diet?: "veg" | "vegan"; limit?: number } = {}) {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return [];
  const match = and(...words.map((w) => or(ilike(s.menuItems.name, like(w)), ilike(s.menuItems.description, like(w)), ilike(s.menuItems.cuisine, like(w)))));
  const items = await loadItems(and(liveItem, fromApproved, match, f.diet === "veg" ? eq(s.menuItems.diet, "veg") : undefined, f.diet === "vegan" ? eq(s.menuItems.isVegan, true) : undefined), f.limit ?? 24,
    [sql`(${s.menuItems.name} ilike ${like(q.trim())}) desc`, desc(s.menuItems.soldCount)]);
  return withRestaurant(items);
}
export const dishesByIds = async (ids: string[]) => (ids.length ? withRestaurant(await loadItems(inArray(s.menuItems.id, ids))) : []);
export const healthyDishes = async (limit = 8) => withRestaurant(await loadItems(and(liveItem, fromApproved, sql`${s.menuItems.tags} && array['light','low-oil','high-protein']`, eq(s.menuItems.mealRole, "main")), limit, [sql`(${s.menuItems.cuisine} = 'Healthy') desc`, desc(s.menuItems.soldCount)]));
export async function surplusDishes(limit = 12) {
  const items = await loadItems(and(liveItem, fromApproved, sql`exists (select 1 from ${s.surplusOffers} where ${s.surplusOffers.menuItemId} = ${s.menuItems.id} and ${liveSurplus()})`), limit);
  return withRestaurant(items);
}

export async function suggest(q: string) {
  const db = await getDb();
  const term = like(q.trim());
  const [restaurants, dishes] = await Promise.all([
    db.select({ name: s.restaurants.name, slug: s.restaurants.slug }).from(s.restaurants).where(and(eq(s.restaurants.status, "approved"), ilike(s.restaurants.name, term))).limit(3),
    db.select({ name: s.menuItems.name, slug: s.restaurants.slug, restaurant: s.restaurants.name }).from(s.menuItems).innerJoin(s.restaurants, eq(s.restaurants.id, s.menuItems.restaurantId))
      .where(and(eq(s.restaurants.status, "approved"), liveItem, ilike(s.menuItems.name, term))).orderBy(desc(s.menuItems.soldCount)).limit(5),
  ]);
  return { restaurants, dishes };
}

/** Codes worth showing. A first-order code is hidden from someone who has already ordered. */
export async function publicCoupons(userId?: string) {
  const db = await getDb();
  const notNew = userId ? sql`(not ${s.coupons.firstOrderOnly} or not exists (select 1 from ${s.orders} where ${s.orders.userId} = ${userId} and ${s.orders.status} not in ('cancelled', 'rejected')))` : undefined;
  return db.select({ code: s.coupons.code, description: s.coupons.description }).from(s.coupons).where(and(eq(s.coupons.isActive, true), sql`${s.coupons.restaurantId} is null`, sql`(${s.coupons.endsAt} is null or ${s.coupons.endsAt} > now())`, notNew)).orderBy(asc(s.coupons.createdAt), asc(s.coupons.code)).limit(6);
}

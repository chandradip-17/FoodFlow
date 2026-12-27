import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Db } from "./index";
import * as s from "./schema";
import { COUPONS, CUSTOMERS, OPTION_PRESETS, RESTAURANTS, RIDERS } from "./seed-data";
import { hashPassword } from "../auth/password";
import { AREAS, AREA_NAMES, photo, type Area } from "@/lib/catalog";
import { priceOrder } from "@/lib/pricing";
import { roadKm, travelMinutes } from "@/lib/geo";
import { endOfTodayIST, startOfDayIST } from "@/lib/format";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";

/** Small seeded PRNG: every reset produces the same catalogue, customers and sales pattern. */
function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HISTORY_DAYS = 28;
const HOUR_WEIGHTS: [number, number][] = [[9, 3], [10, 2], [12, 6], [13, 10], [14, 6], [16, 2], [17, 3], [18, 5], [19, 10], [20, 13], [21, 10], [22, 5]];
/** Each kitchen has its own busy hours: tiffin in the morning, curries at dinner, desserts late. */
const RUSH: Record<string, [number, number, number]> = { // multiplier for hours: before 12, 12 to 17, after 18
  "saffron-lane": [0.2, 0.8, 1.7], "biryani-bureau": [0.1, 1.3, 1.4], "forno-rosso": [0.1, 0.8, 1.6], "smash-theory": [0.1, 1.1, 1.3],
  "wok-and-ember": [0.1, 0.9, 1.5], "dakshin-tiffin-room": [5, 1.4, 0.4], "greenhouse-kitchen": [1.2, 1.8, 0.6], "sugar-and-steam": [0.8, 0.9, 1.4],
};
const hoursFor = (slug: string) => HOUR_WEIGHTS.map(([h, w]) => [h, w * RUSH[slug][h < 12 ? 0 : h < 18 ? 1 : 2]] as const);
const rs = (n: number) => n * 100;

async function insertAll<T extends object>(db: Db, table: Parameters<Db["insert"]>[0], rows: T[], size = 400) {
  for (let i = 0; i < rows.length; i += size) await db.insert(table).values(rows.slice(i, i + size) as never);
}

/** Several server instances can start or reset at once: one works, the others wait and then see its result. */
const locked = (db: Db, fn: (tx: Db) => Promise<void>) => db.transaction(async (tx) => {
  await tx.execute(sql`select pg_advisory_xact_lock(20261)`);
  await fn(tx as unknown as Db);
});
export const seedIfEmpty = (db: Db) => locked(db, async (tx) => {
  if (!(await tx.select({ id: s.restaurants.id }).from(s.restaurants).limit(1)).length) await seed(tx);
});
export const reseed = (db: Db) => locked(db, async (tx) => { await wipe(tx); await seed(tx); });

export async function wipe(db: Db) {
  await db.execute(sql`truncate users, restaurants, coupons, rate_limits, payment_events, mealmate_messages, uploads restart identity cascade`);
}

export async function seed(db: Db, now = new Date()) {
  const rnd = mulberry32(20261);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
  const weighted = <T,>(xs: readonly (readonly [T, number])[]) => {
    let r = rnd() * xs.reduce((a, [, w]) => a + w, 0);
    for (const [v, w] of xs) if ((r -= w) <= 0) return v;
    return xs[xs.length - 1][0];
  };
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // ------------------------------------------------------------ people
  const users: (typeof s.users.$inferInsert)[] = [];
  const profiles: (typeof s.profiles.$inferInsert)[] = [];
  const addPerson = (role: string, name: string, email: string, extra: Partial<typeof s.profiles.$inferInsert> = {}) => {
    const id = randomUUID();
    users.push({ id, email, role, passwordHash, isDemo: true, createdAt: new Date(now.getTime() - (HISTORY_DAYS + 5 + rnd() * 90) * 864e5) });
    profiles.push({ userId: id, fullName: name, phone: `98${String(Math.floor(rnd() * 1e8)).padStart(8, "0")}`, ...extra });
    return id;
  };
  const emailOf = (name: string, domain: string) => `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@${domain}`;
  const customerIds = CUSTOMERS.map((n, i) => addPerson("customer", n, i === 0 ? DEMO_ACCOUNTS.customer.email : emailOf(n, "guest.foodflow.test"), i === 0 ? { budgetPerPerson: rs(250) } : {}));
  const riderIds = RIDERS.map(([n], i) => addPerson("delivery", n, i === 0 ? DEMO_ACCOUNTS.delivery.email : emailOf(n, "rider.foodflow.test")));
  addPerson("admin", "Zoya Iyer", DEMO_ACCOUNTS.admin.email);
  const ownerIds = RESTAURANTS.map((r, i) => addPerson("restaurant", r.owner, i === 0 ? DEMO_ACCOUNTS.restaurant.email : `${r.slug}@partner.foodflow.test`));

  // ------------------------------------------------------------ catalogue
  const restaurants: (typeof s.restaurants.$inferInsert & { id: string })[] = [];
  const categories: (typeof s.menuCategories.$inferInsert)[] = [];
  type Item = typeof s.menuItems.$inferInsert & { id: string; category: string };
  const items: Item[] = [];
  const groups: (typeof s.customizationGroups.$inferInsert)[] = [];
  const options: (typeof s.customizationOptions.$inferInsert)[] = [];
  const stock: (typeof s.inventory.$inferInsert)[] = [];
  const surplus: (typeof s.surplusOffers.$inferInsert)[] = [];

  for (const r of RESTAURANTS) {
    const restaurantId = randomUUID();
    restaurants.push({
      id: restaurantId, slug: r.slug, name: r.name, description: r.desc, cuisines: r.cuisines, coverImage: photo(r.cover, 1600),
      addressLine: r.line, area: r.area, lat: r.lat, lng: r.lng, priceLevel: r.level, prepMinutes: r.prep,
      baseDeliveryFee: rs(r.fee), freeDeliveryAbove: r.freeAbove ? rs(r.freeAbove) : null, minOrder: rs(r.min),
      isPureVeg: r.pureVeg ?? false, sustainablePackaging: r.green ?? false, status: "approved",
      createdAt: new Date(now.getTime() - 200 * 864e5),
    });
    Object.entries(r.menu).forEach(([catName, list], ci) => {
      const categoryId = randomUUID();
      categories.push({ id: categoryId, restaurantId, name: catName, sort: ci });
      list.forEach((it, idx) => {
        const id = randomUUID();
        items.push({
          id, restaurantId, categoryId, category: catName, name: it.name, description: it.desc, price: rs(it.price), image: photo(it.img, 900),
          diet: it.diet ?? "veg", isVegan: it.vegan ?? false, spiceLevel: it.spice ?? 0, serves: it.serves ?? 1, mealRole: it.role,
          cuisine: it.cuisine ?? r.cuisines[0], allergens: it.allergens ?? [], tags: it.tags ?? [], isAvailable: !it.off,
          createdAt: new Date(now.getTime() - 200 * 864e5 + (ci * 20 + idx) * 1000),
        });
        stock.push({ menuItemId: id, quantity: it.stock ?? 25, lowStockAt: 8 });
        if (it.surplus) surplus.push({ menuItemId: id, price: rs(it.surplus.price), quantityTotal: it.surplus.qty + 4, quantityLeft: it.surplus.qty, portionGrams: it.surplus.grams, endsAt: endOfTodayIST() });
        (it.opts ?? []).forEach((key, gi) => {
          const p = OPTION_PRESETS[key];
          const groupId = randomUUID();
          groups.push({ id: groupId, menuItemId: id, name: p.name, kind: p.kind, minSelect: p.min, maxSelect: p.max, sort: gi });
          p.options.forEach(([name, delta], oi) => options.push({ groupId, name, priceDelta: rs(delta), isDefault: p.min > 0 && oi === 0, sort: oi }));
        });
      });
    });
  }

  // One kitchen that has just applied, so the admin has something to approve. It is hidden from customers until then.
  const applicant = { owner: addPerson("restaurant", "Farida Contractor", "parsi-corner@partner.foodflow.test"), id: randomUUID(), category: randomUUID() };
  const applicantDishes = ["Pav Bhaji", "Vada Pav Pair"].map((name, i) => ({
    id: randomUUID(), restaurantId: applicant.id, categoryId: applicant.category, name, description: ["Buttery mashed vegetables with toasted rolls.", "Two spiced potato fritters in soft rolls with garlic chutney."][i], price: rs([139, 79][i]), image: null,
    diet: "veg" as const, spiceLevel: 2, serves: 1, mealRole: (["main", "starter"] as const)[i], cuisine: "Street Food", allergens: ["gluten", "dairy"], tags: [],
  }));

  // ------------------------------------------------------------ addresses
  const addresses: (typeof s.addresses.$inferInsert)[] = [];
  const home = customerIds.map((userId, i) => {
    const area: Area = i === 0 ? "Domlur" : AREA_NAMES[i % AREA_NAMES.length];
    const a = AREAS[area];
    const row = { userId, label: "Home", line1: `Flat ${100 + i * 7}, ${pick(["Palm Court", "Lakeview", "Gulmohar House", "Cedar Heights"])}`, landmark: null, area, pincode: a.pincode, lat: a.lat + (rnd() - 0.5) * 0.004, lng: a.lng + (rnd() - 0.5) * 0.004, isDefault: true };
    addresses.push(row);
    return row;
  });
  addresses.push({ userId: customerIds[0], label: "Work", line1: "4th floor, Prism Tower", landmark: "Opposite the metro station", area: "MG Road", pincode: "560001", lat: 12.9751, lng: 77.6071, isDefault: false });

  // ------------------------------------------------------------ orders
  const orders: (typeof s.orders.$inferInsert & { id: string; createdAt: Date })[] = [];
  const orderItems: (typeof s.orderItems.$inferInsert)[] = [];
  const history: (typeof s.orderStatusHistory.$inferInsert)[] = [];
  const pays: (typeof s.payments.$inferInsert)[] = [];
  const assignments: (typeof s.deliveryAssignments.$inferInsert)[] = [];
  const reviews: (typeof s.reviews.$inferInsert)[] = [];
  const surplusIds = new Map(surplus.map((o) => [o.menuItemId, o]));

  type Status = (typeof s.orderStatus.enumValues)[number];
  const LIFECYCLE: Status[] = ["placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered"];
  function addOrder(o: { ri: number; ci: number; at: Date; status: Status; lines: [Item, number][]; rider?: number; surplusLine?: boolean }) {
    const r = restaurants[o.ri];
    const addr = home[o.ci];
    const km = roadKm(r, addr);
    const id = randomUUID();
    const lineRows = o.lines.map(([it, quantity], i) => {
      const offer = o.surplusLine && i === 0 ? surplusIds.get(it.id) : undefined;
      return { orderId: id, menuItemId: it.id, name: it.name, category: it.category, image: it.image, diet: it.diet, unitPrice: offer ? offer.price : it.price, quantity, isSurplus: Boolean(offer) };
    });
    const subtotal = lineRows.reduce((a, l) => a + l.unitPrice * l.quantity, 0);
    const t = priceOrder({ subtotal, km, rules: { baseDeliveryFee: r.baseDeliveryFee, freeDeliveryAbove: r.freeDeliveryAbove ?? null, minOrder: r.minOrder ?? 0 } });
    const prep = r.prepMinutes ?? 20;
    const travel = travelMinutes(km);
    const total = prep + travel + Math.round(rnd() * 8 - 2);
    const method = pick(["upi", "upi", "card", "cod"] as const);
    const done = o.status === "delivered";
    orders.push({
      id, userId: customerIds[o.ci], restaurantId: r.id, status: o.status, ...t, commissionBps: 1500, paymentMethod: method,
      paymentStatus: o.status === "cancelled" ? (method === "cod" ? "pending" : "refunded") : done || method !== "cod" ? "paid" : "pending",
      address: { label: addr.label, line1: addr.line1, area: addr.area, pincode: addr.pincode, lat: addr.lat, lng: addr.lng },
      prepMinutes: prep, travelMinutes: travel, etaAt: new Date(o.at.getTime() + (prep + travel) * 6e4), idempotencyKey: `seed-${id}`,
      isSimulated: true, createdAt: o.at, updatedAt: o.at, deliveredAt: done ? new Date(o.at.getTime() + total * 6e4) : null,
    });
    orderItems.push(...lineRows.map(({ isSurplus, ...l }) => ({ ...l, surplusOfferId: isSurplus ? surplusIds.get(l.menuItemId)!.id : null })));
    const reached = o.status === "cancelled" ? (["placed", "cancelled"] as Status[]) : LIFECYCLE.slice(0, LIFECYCLE.indexOf(o.status) + 1);
    reached.forEach((status, i) => history.push({ orderId: id, status, actorRole: "system", note: "Seeded demo history", createdAt: new Date(o.at.getTime() + (total * 6e4 * i) / 5) }));
    pays.push({ orderId: id, provider: method === "cod" ? "cod" : "simulator", method, status: orders[orders.length - 1].paymentStatus, amount: t.total, createdAt: o.at });
    if (o.rider != null && o.status !== "cancelled") {
      const pickedUp = ["out_for_delivery", "delivered"].includes(o.status);
      assignments.push({
        orderId: id, partnerId: riderIds[o.rider], status: done ? "delivered" : pickedUp ? "picked_up" : "accepted", payout: rs(25) + Math.round(km) * rs(5), createdAt: o.at,
        pickedUpAt: pickedUp ? new Date(o.at.getTime() + prep * 6e4) : null, deliveredAt: done ? new Date(o.at.getTime() + total * 6e4) : null,
      });
    }
    return { id, restaurantId: r.id, userId: customerIds[o.ci], at: o.at };
  }

  // Stable ids up front so order lines can reference surplus offers.
  surplus.forEach((o) => (o.id = randomUUID()));
  const byRestaurant = restaurants.map((r) => items.filter((i) => i.restaurantId === r.id && i.isAvailable));
  const popularity = (it: Item) => (it.tags?.includes("bestseller") ? 6 : 2) + (it.price < rs(200) ? 1 : 0);
  function basket(ri: number): [Item, number][] {
    const menu = byRestaurant[ri];
    const lead = weighted(menu.filter((i) => ["main", "curry", "dessert"].includes(i.mealRole)).map((i) => [i, popularity(i)] as const));
    const lines: [Item, number][] = [[lead, rnd() < 0.2 ? 2 : 1]];
    const breads = menu.filter((i) => i.mealRole === "bread");
    if (lead.mealRole === "curry" && breads.length) lines.push([breads[0], 2 + Math.floor(rnd() * 3)]);
    const extras = menu.filter((i) => ["side", "starter", "drink", "dessert"].includes(i.mealRole) && i.id !== lead.id);
    if (extras.length && rnd() < 0.6) lines.push([weighted(extras.map((i) => [i, popularity(i)] as const)), 1]);
    return lines;
  }

  const reviewable: ReturnType<typeof addOrder>[][] = restaurants.map(() => []);
  for (let d = HISTORY_DAYS; d >= 0; d--) {
    const start = startOfDayIST(-d, now);
    const weekday = new Date(start.getTime() + 12 * 3600e3).getUTCDay();
    const busy = [1.3, 0.75, 0.8, 0.9, 1, 1.35, 1.5][weekday] * (1 + (HISTORY_DAYS - d) / 90);
    RESTAURANTS.forEach((r, ri) => {
      const n = Math.max(1, Math.round(r.daily * busy + (rnd() - 0.5) * 2));
      for (let k = 0; k < n; k++) {
        const at = new Date(start.getTime() + weighted(hoursFor(r.slug)) * 3600e3 + rnd() * 3500e3);
        if (at.getTime() > now.getTime() - 90 * 6e4) continue;
        const lines = basket(ri);
        const o = addOrder({ ri, ci: 1 + Math.floor(rnd() * (customerIds.length - 1)), at, status: rnd() < 0.04 ? "cancelled" : "delivered", lines, rider: Math.floor(rnd() * riderIds.length), surplusLine: rnd() < 0.25 });
        if (orders[orders.length - 1].status === "delivered") reviewable[ri].push(o);
      }
    });
  }

  // The demo customer's own history, which powers "similar to my last order".
  const find = (ri: number, name: string) => items.find((i) => i.restaurantId === restaurants[ri].id && i.name === name)!;
  const mine = (days: number, hour: number, ri: number, lines: [string, number][]) =>
    addOrder({ ri, ci: 0, at: new Date(startOfDayIST(-days, now).getTime() + hour * 3600e3), status: "delivered", lines: lines.map(([n, q]) => [find(ri, n), q]), rider: 1 });
  mine(24, 20.2, 2, [["Margherita", 1], ["Garlic Bread with Herbs", 1]]);
  mine(17, 13.1, 5, [["Masala Dosa Platter", 2], ["Sulaimani Chai", 2]]);
  mine(11, 20.6, 0, [["Paneer Butter Masala", 1], ["Butter Naan", 3]]);
  mine(6, 21, 4, [["Vegetable Hakka Noodles", 1], ["Steamed Vegetable Momos", 1]]);
  mine(2, 20.4, 0, [["Palak Paneer", 1], ["Butter Naan", 2], ["Punjabi Samosa Pair", 1]]);

  // A few live orders so the portals are not empty on first open. None belong to the demo rider.
  const ago = (m: number) => new Date(now.getTime() - m * 6e4);
  addOrder({ ri: 0, ci: 3, at: ago(3), status: "placed", lines: [[find(0, "Kadhai Chana"), 1], [find(0, "Butter Naan"), 2]] });
  addOrder({ ri: 0, ci: 5, at: ago(14), status: "preparing", lines: [[find(0, "Butter Chicken"), 1], [find(0, "Butter Naan"), 3]], rider: 1 });
  addOrder({ ri: 0, ci: 7, at: ago(31), status: "out_for_delivery", lines: [[find(0, "Dark Copper Thali"), 2]], rider: 2 });
  addOrder({ ri: 3, ci: 8, at: ago(9), status: "confirmed", lines: [[find(3, "The Original Smash"), 2], [find(3, "Salted Fries"), 1]], rider: 3 });

  RESTAURANTS.forEach((r, ri) => {
    const pool = reviewable[ri].filter((o) => o.at < startOfDayIST(-1, now));
    for (let i = 0; i < Math.min(18, pool.length); i++) {
      const o = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const written = r.reviews[i];
      reviews.push({ orderId: o.id, userId: o.userId, restaurantId: o.restaurantId, rating: written ? written[0] : weighted([[5, 6], [4, 5], [3, 1]] as const), comment: written ? written[1] : null, createdAt: new Date(o.at.getTime() + 3 * 3600e3) });
    }
  });

  orders.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  // ------------------------------------------------------------ write
  await insertAll(db, s.users, users);
  await insertAll(db, s.profiles, profiles);
  await insertAll(db, s.restaurants, restaurants);
  await insertAll(db, s.restaurantStaff, ownerIds.map((userId, i) => ({ userId, restaurantId: restaurants[i].id })));
  await insertAll(db, s.menuCategories, categories);
  await insertAll(db, s.menuItems, items.map(({ category: _category, ...i }) => i));
  await insertAll(db, s.customizationGroups, groups);
  await insertAll(db, s.customizationOptions, options);
  await insertAll(db, s.inventory, stock);
  await insertAll(db, s.surplusOffers, surplus);
  await insertAll(db, s.restaurants, [{ id: applicant.id, slug: "parsi-corner", name: "Parsi Corner", description: "Mumbai street classics from a family kitchen.", cuisines: ["Street Food"], coverImage: restaurants[5].coverImage, addressLine: "8, 100 Feet Road", area: "Indiranagar", lat: AREAS.Indiranagar.lat, lng: AREAS.Indiranagar.lng, prepMinutes: 20, baseDeliveryFee: rs(29), minOrder: rs(99), status: "pending", createdAt: new Date(now.getTime() - 5 * 3600e3) }]);
  await insertAll(db, s.restaurantStaff, [{ userId: applicant.owner, restaurantId: applicant.id }]);
  await insertAll(db, s.menuCategories, [{ id: applicant.category, restaurantId: applicant.id, name: "Street classics", sort: 0 }]);
  await insertAll(db, s.menuItems, applicantDishes);
  await insertAll(db, s.inventory, applicantDishes.map((d) => ({ menuItemId: d.id, quantity: 25, lowStockAt: 8 })));
  await insertAll(db, s.addresses, addresses);
  await insertAll(db, s.coupons, COUPONS.map((c) => ({ ...c })));
  await insertAll(db, s.deliveryPartners, riderIds.map((userId, i) => ({ userId, vehicle: RIDERS[i][1], plate: RIDERS[i][2], isOnline: true })));
  await insertAll(db, s.dietaryPreferences, [{ userId: customerIds[0], diet: "veg", cuisines: ["North Indian", "South Indian"], spiceLevel: 2, avoidAllergens: [] }]);
  await insertAll(db, s.orders, orders);
  await insertAll(db, s.orderItems, orderItems);
  await insertAll(db, s.orderStatusHistory, history);
  await insertAll(db, s.payments, pays);
  await insertAll(db, s.deliveryAssignments, assignments);
  await insertAll(db, s.reviews, reviews);
  await insertAll(db, s.favorites, [
    { userId: customerIds[0], restaurantId: restaurants[0].id },
    { userId: customerIds[0], menuItemId: find(5, "Masala Dosa Platter").id },
  ]);
  await insertAll(db, s.notifications, [{ userId: customerIds[0], title: "Tonight's surplus meals are live", body: "Good food at a lower price, while portions last.", href: "/discover?surplus=1" }]);
  await db.execute(sql`update menu_items m set sold_count = x.n from (select oi.menu_item_id id, sum(oi.quantity)::int n from order_items oi join orders o on o.id = oi.order_id where o.status = 'delivered' group by 1) x where x.id = m.id`);
  await db.execute(sql`update restaurants r set rating_avg = x.a, rating_count = x.n from (select restaurant_id id, round(avg(rating), 2) a, count(*)::int n from reviews group by 1) x where x.id = r.id`);
}

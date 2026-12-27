import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "../db";
import * as s from "../db/schema";
import type { Owner } from "../auth/session";
import { extractIntent } from "../ai/llm";
import { aiEnabled } from "../env";
import { dishesByIds, loadItems, type DishCard, type MenuItem } from "./catalog";
import type { Location } from "./location";
import { dietAllows, SPICE, TAGS, type DietPref, type MealRole, type Tag } from "@/lib/catalog";
import { hourIST, plural, rupees } from "@/lib/format";
import { MAX_DELIVERY_KM, roadKm, travelMinutes } from "@/lib/geo";
import { normalise, parseIntent, type Intent } from "@/lib/intent";
import { cheapestPlan, planMeals, type Bundle, type Candidate, type Constraints, type Kitchen } from "@/lib/optimizer";
import { daypart, newcomer, scoreItem, type Daypart, type Signals, type TasteProfile } from "@/lib/recommend";
import type { builderSchema } from "@/lib/schemas";

// ---------------------------------------------------------------- what we know about the customer
async function loadProfile(userId: string | undefined): Promise<TasteProfile & { avoidAllergens: string[]; last: { items: string[]; cuisines: string[]; names: string[]; restaurant: string } | null }> {
  if (!userId) return { ...newcomer, avoidAllergens: [], last: null };
  const db = await getDb();
  const [[prefs], [profile], favs, history] = await Promise.all([
    db.select().from(s.dietaryPreferences).where(eq(s.dietaryPreferences.userId, userId)),
    db.select({ budget: s.profiles.budgetPerPerson }).from(s.profiles).where(eq(s.profiles.userId, userId)),
    db.select().from(s.favorites).where(eq(s.favorites.userId, userId)),
    db.select({ orderId: s.orders.id, itemId: s.menuItems.id, name: s.menuItems.name, role: s.menuItems.mealRole, cuisine: s.menuItems.cuisine, quantity: s.orderItems.quantity, restaurant: s.restaurants.name })
      .from(s.orders).innerJoin(s.orderItems, eq(s.orderItems.orderId, s.orders.id)).innerJoin(s.menuItems, eq(s.menuItems.id, s.orderItems.menuItemId)).innerJoin(s.restaurants, eq(s.restaurants.id, s.orders.restaurantId))
      .where(and(eq(s.orders.userId, userId), sql`${s.orders.status} not in ('cancelled', 'rejected', 'pending_payment')`)).orderBy(desc(s.orders.createdAt)).limit(120),
  ]);
  const orderedCuisines = new Map<string, number>();
  const substantial = history.filter((h) => ["main", "curry", "dessert"].includes(h.role));
  substantial.forEach((h) => orderedCuisines.set(h.cuisine, (orderedCuisines.get(h.cuisine) ?? 0) + h.quantity));
  const lastRows = history.filter((h) => h.orderId === history[0]?.orderId);
  const lastMain = lastRows.filter((h) => ["main", "curry", "dessert"].includes(h.role));
  return {
    diet: (prefs?.diet as DietPref) ?? "any", cuisines: prefs?.cuisines ?? [], budget: profile?.budget ?? null, spice: prefs?.spiceLevel ?? null, avoidAllergens: prefs?.avoidAllergens ?? [],
    orderedItems: new Set(history.map((h) => h.itemId)), orderedCuisines,
    favoriteItems: new Set(favs.flatMap((f) => f.menuItemId ?? [])), favoriteRestaurants: new Set(favs.flatMap((f) => f.restaurantId ?? [])),
    last: lastRows.length ? { items: lastRows.map((h) => h.itemId), cuisines: [...new Set((lastMain.length ? lastMain : lastRows).map((h) => h.cuisine))], names: (lastMain.length ? lastMain : lastRows).map((h) => h.name), restaurant: lastRows[0].restaurant } : null,
  };
}

const RANGE = { late: [23, 5], breakfast: [5, 11], lunch: [11, 16], snack: [16, 19], dinner: [19, 23] } as const;
async function loadMarket(when?: Daypart | null) {
  const db = await getDb();
  const part = when ?? daypart(hourIST());
  const [from, to] = RANGE[part];
  const hour = sql`extract(hour from ${s.orders.createdAt} at time zone 'Asia/Kolkata')`;
  const [items, restaurants, share] = await Promise.all([
    loadItems(eq(s.menuItems.isAvailable, true)),
    db.select().from(s.restaurants).where(and(eq(s.restaurants.status, "approved"), eq(s.restaurants.isOpen, true))),
    db.select({ id: s.orderItems.menuItemId, all: sql<number>`count(*)::int`, now: sql<number>`count(*) filter (where ${from > to ? sql`${hour} >= ${from} or ${hour} < ${to}` : sql`${hour} >= ${from} and ${hour} < ${to}`})::int` })
      .from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId)).where(gt(s.orders.createdAt, sql`now() - interval '30 days'`)).groupBy(s.orderItems.menuItemId),
  ]);
  // Lift: does this dish sell more in this part of the day than dishes do on average? Smoothed so a few orders cannot dominate.
  const usual = share.reduce((a, x) => a + x.now, 0) / Math.max(1, share.reduce((a, x) => a + x.all, 0)) || 0.01;
  const nowBy = new Map(share.map((x) => [x.id, Math.min(1, (x.now + usual * 6) / (x.all + 6) / usual / 2)]));
  const maxSold = Math.max(1, ...items.map((i) => i.soldCount));
  const open = new Map(restaurants.map((r) => [r.id, r]));
  const signals = (i: MenuItem): Signals => ({ rating: open.get(i.restaurantId)?.ratingAvg ?? 3, maxSold, daypartShare: nowBy.get(i.id) ?? 0, daypart: part });
  return { items: items.filter((i) => open.has(i.restaurantId)), open, signals };
}

// ---------------------------------------------------------------- home page recommendations
export type Recommendation = DishCard & { reasons: string[] };
export async function recommendDishes(userId: string | undefined, at: Location, limit = 8): Promise<Recommendation[]> {
  const [profile, market] = await Promise.all([loadProfile(userId), loadMarket()]);
  const ranked = market.items
    .filter((i) => i.stock > 0 && ["main", "curry", "dessert"].includes(i.mealRole) && dietAllows(profile.diet, i) && !i.allergens.some((a) => profile.avoidAllergens.includes(a)) && roadKm(market.open.get(i.restaurantId)!, at) <= MAX_DELIVERY_KM)
    .map((i) => ({ i, ...scoreItem(i, profile, market.signals(i)) })).sort((a, b) => b.score - a.score || a.i.name.localeCompare(b.i.name));
  const perKitchen = new Map<string, number>();
  const picks = ranked.filter(({ i }) => { const n = (perKitchen.get(i.restaurantId) ?? 0) + 1; perKitchen.set(i.restaurantId, n); return n <= 2; }).slice(0, limit);
  const cards = await dishesByIds(picks.map((p) => p.i.id));
  return picks.map((p) => ({ ...cards.find((c) => c.id === p.i.id)!, reasons: p.reasons }));
}

// ---------------------------------------------------------------- bundles
export type BundleView = {
  restaurant: { id: string; slug: string; name: string; rating: number; km: number };
  lines: { menuItemId: string; surplusOfferId: string | null; optionIds: string[]; name: string; image: string | null; diet: "veg" | "egg" | "non_veg"; quantity: number; unitPrice: number; reasons: string[] }[];
  totals: Bundle["totals"]; remaining: number | null; etaMinutes: number; servings: number; reasons: string[];
};
export type PlanResult = { bundles: BundleView[]; notes: string[]; nearMiss: { total: number; restaurant: string } | null; considered: number; kitchens: number };

type Search = {
  budget: number | null; people: number; style: Intent["style"]; diet: DietPref; spice: number | null; tags: Tag[]; cuisines: string[]; avoidAllergens: string[];
  keywords: string[]; exclude: string[]; maxMinutes: number | null; mealTime?: Daypart | null; notLike?: string[];
};

const matches = (i: MenuItem, word: string) => {
  const w = word.replace(/(es|s)$/, "");
  return `${i.name} ${i.cuisine} ${i.description}`.toLowerCase().includes(w);
};

export async function findMeals(search: Search, userId: string | undefined, at: Location): Promise<PlanResult> {
  const [profile, market] = await Promise.all([loadProfile(userId), loadMarket(search.mealTime)]);
  const notes: string[] = [];
  const allowed = market.items.filter((i) => dietAllows(search.diet, i) && !i.allergens.some((a) => search.avoidAllergens.includes(a)) && !search.exclude.some((w) => matches(i, w)));
  const keywords = search.keywords.filter((k) => {
    const found = allowed.some((i) => matches(i, k));
    if (!found) notes.push(`Nothing on tonight's menus matches “${k}” with your other requirements.`);
    return found;
  });
  const mildOption = (i: MenuItem) => i.groups.find((g) => g.kind === "spice")?.options.find((o) => o.name === "Mild");

  const build = (relax: { tags: boolean; cuisine: boolean }): Kitchen[] => {
    const tags = relax.tags ? [] : search.tags;
    const cuisines = relax.cuisine ? [] : search.cuisines;
    return [...market.open.values()].flatMap((r) => {
      const km = roadKm(r, at);
      const etaMinutes = r.prepMinutes + travelMinutes(km);
      if (km > MAX_DELIVERY_KM || (search.maxMinutes && etaMinutes > search.maxMinutes)) return [];
      const items = allowed.filter((i) => i.restaurantId === r.id).flatMap((i): Candidate[] => {
        if (search.spice != null && search.spice <= 1 && i.spiceLevel > 1 && !(i.spiceLevel === 2 && mildOption(i))) return [];
        const signals = market.signals(i);
        const taste = scoreItem(i, profile, signals);
        const tagHits = search.tags.filter((t) => i.tags.includes(t));
        const wanted = keywords.some((k) => matches(i, k));
        const spiceFit = search.spice == null ? 0.5 : 1 - Math.abs(search.spice - i.spiceLevel) / 3;
        const base = 0.4 * (search.tags.length ? tagHits.length / search.tags.length : 0.5) + 0.3 * (keywords.length ? Number(wanted) : 0.5) + 0.2 * spiceFit + 0.1 * (search.cuisines.length ? Number(search.cuisines.includes(i.cuisine)) : 0.5);
        // Naming the meal ("dinner") makes what people actually order at that hour matter more.
        const fit = search.mealTime ? 0.7 * base + 0.3 * signals.daypartShare : base;
        const score = Math.max(0, 0.45 * taste.score + 0.55 * fit - (search.notLike?.includes(i.id) ? 0.25 : 0));
        const reasons = [...tagHits.map((t) => `Listed as ${TAGS[t].toLowerCase()}`), ...(wanted ? ["You asked for this"] : []), ...(search.spice != null && search.spice >= 2 && i.spiceLevel >= 2 ? [`${SPICE[i.spiceLevel]} spice`] : []), ...taste.reasons].slice(0, 2);
        const common = {
          menuItemId: i.id, name: i.name, role: i.mealRole as MealRole, serves: i.serves, spice: i.spiceLevel, score, wanted, reasons,
          // A side that a snack or dessert request is about still counts; within a meal the main dish carries the requirement.
          lead: tags.every((t) => i.tags.includes(t)) && (!cuisines.length || cuisines.includes(i.cuisine)), optionIds: optionsFor(i, search.spice, mildOption(i)?.id),
        };
        const full: Candidate[] = i.stock > 0 ? [{ ...common, surplusOfferId: null, price: i.price, maxQty: Math.min(20, i.stock) }] : [];
        return i.surplus ? [{ ...common, surplusOfferId: i.surplus.id, price: i.surplus.price, maxQty: Math.min(20, i.surplus.left), reasons: ["Surplus portion at a lower price", ...reasons].slice(0, 2) }, ...full] : full;
      });
      return items.length ? [{ restaurantId: r.id, name: r.name, rules: { baseDeliveryFee: r.baseDeliveryFee, freeDeliveryAbove: r.freeDeliveryAbove, minOrder: r.minOrder }, km, etaMinutes, rating: r.ratingAvg, items }] : [];
    });
  };
  const constraints: Constraints = { budget: search.budget, people: search.people, style: search.style, typical: (profile.budget ?? 25_000) * search.people, needWanted: keywords.length > 0, needSpicy: (search.spice ?? 0) >= 2 };

  // Diet, allergens, budget and time are never relaxed. Preferences are, in this order, and we say so.
  let kitchens = build({ tags: false, cuisine: false });
  let bundles = planMeals(kitchens, constraints);
  if (!bundles.length && search.tags.length) {
    const relaxed = build({ tags: true, cuisine: false });
    bundles = planMeals(relaxed, constraints);
    if (bundles.length) { kitchens = relaxed; notes.push(`No combination listed as ${search.tags.map((t) => TAGS[t].toLowerCase()).join(" and ")} fits everything else, so these are the closest matches.`); }
  }
  if (!bundles.length && (search.cuisines.length || keywords.length || constraints.needSpicy)) {
    const relaxed = build({ tags: true, cuisine: true });
    bundles = planMeals(relaxed, { ...constraints, needWanted: false, needSpicy: false });
    if (bundles.length) { kitchens = relaxed; notes.push(`I could not fit ${[...search.cuisines, ...keywords].join(" or ") || "a spicy dish"} within your other limits. These meet the rest of your request.`); }
  }
  const near = bundles.length || !search.budget ? null : cheapestPlan(kitchens, constraints);
  return {
    bundles: bundles.map((b) => toView(b, search, market.items, market.open)), notes, considered: kitchens.reduce((a, k) => a + k.items.length, 0), kitchens: kitchens.length,
    nearMiss: near ? { total: near.totals.total, restaurant: near.kitchen.name } : null,
  };
}

function optionsFor(i: MenuItem, spice: number | null, mildId?: string) {
  return i.groups.flatMap((g) => {
    if (!g.minSelect) return [];
    if (g.kind === "spice" && spice != null) {
      const pick = spice <= 1 ? mildId : g.options.find((o) => o.name === (spice === 3 ? "Hot" : "Medium"))?.id;
      if (pick) return [pick];
    }
    return g.options.filter((o) => o.isDefault).slice(0, g.maxSelect).map((o) => o.id);
  });
}

function toView(b: Bundle, search: Search, items: MenuItem[], open: Map<string, typeof s.restaurants.$inferSelect>): BundleView {
  const r = open.get(b.kitchen.restaurantId)!;
  const byId = new Map(items.map((i) => [i.id, i]));
  const saved = b.lines.reduce((a, l) => a + (l.item.surplusOfferId ? (byId.get(l.item.menuItemId)!.price - l.item.price) * l.quantity : 0), 0);
  // Every sentence below restates a number or a fact computed above.
  const reasons = [
    `Serves ${plural(b.servings, "person", "people")}${b.lines.length > 1 ? ` with ${plural(new Set(b.lines.map((l) => l.item.menuItemId)).size, "different dish", "different dishes")}` : ""}`,
    search.budget ? (search.budget > b.totals.total ? `${rupees(search.budget - b.totals.total)} under budget with delivery and tax included` : "Exactly on budget with delivery and tax included") : null,
    search.diet === "veg" ? "Every dish is vegetarian" : search.diet === "vegan" ? "Every dish is vegan" : search.diet === "egg" ? "No meat or fish" : null,
    search.avoidAllergens.length ? `No ${search.avoidAllergens.join(" or ")} in the listed allergens` : null,
    search.maxMinutes ? `Estimated ${b.kitchen.etaMinutes} min, inside your ${search.maxMinutes} min limit` : null,
    b.totals.deliveryFee === 0 ? "Qualifies for free delivery" : null,
    saved > 0 ? `Includes surplus food, saving ${rupees(saved)}` : null,
    r.ratingAvg >= 4.2 ? `${r.name} is rated ${r.ratingAvg.toFixed(1)} from ${plural(r.ratingCount, "review")}` : null,
  ].filter((x): x is string => Boolean(x));
  return {
    restaurant: { id: r.id, slug: r.slug, name: r.name, rating: r.ratingAvg, km: Math.round(b.kitchen.km * 10) / 10 },
    lines: b.lines.map(({ item, quantity }) => { const i = byId.get(item.menuItemId)!; return { menuItemId: i.id, surplusOfferId: item.surplusOfferId, optionIds: item.optionIds, name: i.name, image: i.image, diet: i.diet, quantity, unitPrice: item.price, reasons: item.reasons }; }),
    totals: b.totals, remaining: search.budget == null ? null : search.budget - b.totals.total, etaMinutes: b.kitchen.etaMinutes, servings: b.servings, reasons: reasons.slice(0, 5),
  };
}

export const buildMeal = (input: z.infer<typeof builderSchema>, userId: string | undefined, at: Location) =>
  findMeals({ budget: input.budget, people: input.people, style: "meal", diet: input.diet, spice: input.spice ?? null, tags: input.tags, cuisines: input.cuisines, avoidAllergens: input.avoidAllergens, keywords: [], exclude: [], maxMinutes: input.maxMinutes ?? null }, userId, at);

// ---------------------------------------------------------------- MealMate
export type AssistantPayload = { intent: Intent; understood: string[]; plan: PlanResult; engine: "ai" | "rules"; bestTotal: number | null };
export type ChatMessage = { id: string; role: "user" | "assistant"; content: string; payload: AssistantPayload | null; createdAt: Date };

const mine = (o: Owner) => (o.userId ? eq(s.mealmateMessages.userId, o.userId) : and(isNull(s.mealmateMessages.userId), eq(s.mealmateMessages.guestToken, o.guestToken!)));
export async function chatHistory(owner: Owner | null, limit = 30): Promise<ChatMessage[]> {
  if (!owner) return [];
  const db = await getDb();
  const rows = await db.select().from(s.mealmateMessages).where(mine(owner)).orderBy(desc(s.mealmateMessages.createdAt)).limit(limit);
  return rows.reverse() as ChatMessage[];
}
export const clearChat = async (owner: Owner | null) => { if (owner) await (await getDb()).delete(s.mealmateMessages).where(mine(owner)); };

export async function askMealMate(message: string, owner: Owner, at: Location): Promise<ChatMessage[]> {
  const db = await getDb();
  const [previousRow] = await db.select().from(s.mealmateMessages).where(and(mine(owner), eq(s.mealmateMessages.role, "assistant"))).orderBy(desc(s.mealmateMessages.createdAt)).limit(1);
  const previous = (previousRow?.payload as AssistantPayload | null) ?? null;
  const fromAi = await extractIntent(message, previous?.intent ?? null);
  const intent = normalise(fromAi ?? parseIntent(message, previous?.intent));
  const reply = await answer(intent, owner.userId, at, previous?.bestTotal ?? null, fromAi ? "ai" : "rules");
  const who = owner.userId ? { userId: owner.userId } : { guestToken: owner.guestToken };
  const now = Date.now();
  return (await db.insert(s.mealmateMessages).values([
    { ...who, role: "user", content: message, createdAt: new Date(now) }, { ...who, role: "assistant", content: reply.text, payload: reply.payload, createdAt: new Date(now + 1) },
  ]).returning()) as ChatMessage[];
}

const MEAT = /chicken|lamb|mutton|keema|salmon|prawn|fish|kebab/;
const summarise = (lines: BundleView["lines"]) => {
  const count = new Map<string, number>();
  lines.forEach((l) => count.set(l.name, (count.get(l.name) ?? 0) + l.quantity));
  return [...count].map(([name, n]) => (n > 1 ? `${n} × ${name}` : name)).join(", ");
};
async function answer(intent: Intent, userId: string | undefined, at: Location, lastTotal: number | null, engine: "ai" | "rules"): Promise<{ text: string; payload: AssistantPayload }> {
  const profile = await loadProfile(userId);
  const understood: string[] = [];
  const notes: string[] = [];
  let budget = intent.budget ? intent.budget * 100 : null;
  if (intent.cheaper && lastTotal) { budget = Math.min(budget ?? Infinity, lastTotal - 100); intent = { ...intent, budget: Math.floor(budget / 100) }; }
  if (budget) understood.push(`Up to ${rupees(budget)} in total`);
  const people = intent.people ?? 1;
  understood.push(intent.people ? `For ${plural(people, "person", "people")}` : "For 1 person (assumed)");
  // Asking for chicken by name outranks a saved vegetarian preference, for this request only.
  const asksForMeat = !intent.diet && profile.diet !== "any" && intent.keywords.some((k) => MEAT.test(k));
  const diet: DietPref = (intent.diet as DietPref | null) ?? (asksForMeat ? "any" : profile.diet);
  if (asksForMeat) notes.push("Your profile says vegetarian. You asked for meat or fish, so I included it this time.");
  if (diet !== "any") understood.push({ veg: "Vegetarian", egg: "Vegetarian with egg", vegan: "Vegan" }[diet] + (intent.diet ? "" : " (your profile)"));
  const avoidAllergens = [...new Set([...intent.avoidAllergens, ...profile.avoidAllergens])];
  if (avoidAllergens.length) understood.push(`Avoiding ${avoidAllergens.join(", ")}`);
  if (intent.exclude.length) understood.push(`Without ${intent.exclude.join(", ")}`);
  if (intent.spice != null) understood.push(intent.spice === 0 ? "Not spicy" : `${SPICE[intent.spice]} spice`);
  understood.push(...intent.tags.map((t) => TAGS[t]), ...intent.keywords.map((k) => k[0].toUpperCase() + k.slice(1)));
  if (intent.maxMinutes) understood.push(`Within ${intent.maxMinutes} min`);

  let cuisines: string[] = intent.cuisines;
  let notLike: string[] | undefined;
  if (intent.similarToLast) {
    if (profile.last) {
      cuisines = cuisines.length ? cuisines : profile.last.cuisines;
      notLike = profile.last.items;
      notes.push(`Your last order was ${profile.last.names.slice(0, 2).join(" and ")} from ${profile.last.restaurant}.`);
    } else notes.push(userId ? "You have not ordered yet, so I used what is popular right now." : "Sign in and I can use your past orders. For now I used what is popular.");
  }
  understood.push(...cuisines);

  const plan = await findMeals({ budget, people, style: intent.style, diet, spice: intent.spice, tags: intent.tags, cuisines, avoidAllergens, keywords: intent.keywords, exclude: intent.exclude, maxMinutes: intent.maxMinutes, mealTime: intent.mealTime, notLike }, userId, at);
  if (intent.tags.includes("high-protein") || intent.tags.includes("low-oil")) notes.push("“High protein” and “less oily” are the restaurants' own labels. Measured nutrition is not available.");
  if (intent.unsupported.length) notes.push(`I cannot confirm ${intent.unsupported.join(" or ")}; restaurants do not publish that information here. Please ask the restaurant before ordering.`);
  if (avoidAllergens.length) notes.push("Allergens are declared by restaurants. If your allergy is serious, call the kitchen first.");
  plan.notes = [...notes, ...plan.notes];

  const best = plan.bundles[0];
  const text = best
    ? `${best.restaurant.name} is my pick: ${summarise(best.lines)}. ${rupees(best.totals.total)} all in, about ${best.etaMinutes} minutes away.`
    : plan.nearMiss && budget ? `Nothing complete fits ${rupees(budget)} for ${plural(people, "person", "people")} once delivery and tax are added. The least it would take is ${rupees(plan.nearMiss.total)}, from ${plan.nearMiss.restaurant}.`
    : plan.kitchens === 0 && intent.maxMinutes ? `No open kitchen can reach ${at.label} in ${intent.maxMinutes} minutes right now. Try allowing a little longer.`
    : "I could not find a meal that meets all of that right now. Try loosening one requirement.";
  return { text, payload: { intent, understood, plan, engine, bestTotal: best?.totals.total ?? null } };
}
export const mealmateEngine = () => (aiEnabled() ? "ai" : "rules");

import type { MealRole } from "./catalog";
import { priceOrder, type FeeRules, type Totals } from "./pricing";

/**
 * Deterministic meal bundling. For each kitchen: build every sensible way to feed the party
 * (shared or individual mains, or curries matched with bread or rice), keep the best partial
 * plans, then add extras while the *full* price, fees and tax included, stays inside budget.
 */
export type Candidate = {
  menuItemId: string; surplusOfferId: string | null; name: string; role: MealRole; price: number; serves: number; spice: number; maxQty: number;
  /** 0..1 how well the dish suits this customer and request */
  score: number;
  /** eligible to be the centre of the meal (matches required tags, cuisine) */
  lead: boolean;
  /** satisfies an explicit "I want X" */
  wanted: boolean;
  optionIds: string[]; reasons: string[];
};
export type Kitchen = { restaurantId: string; name: string; rules: FeeRules; km: number; etaMinutes: number; rating: number; items: Candidate[] };
export type Constraints = { budget: number | null; /** comfortable spend when no budget was given */ typical: number; people: number; style: "meal" | "snack" | "dessert" | "drink"; needWanted: boolean; needSpicy: boolean };
export type Line = { item: Candidate; quantity: number };
export type Bundle = { kitchen: Kitchen; lines: Line[]; totals: Totals; score: number; servings: number };

const LEAD_ROLES: Record<Constraints["style"], MealRole[]> = { meal: ["main", "curry"], snack: ["starter", "side"], dessert: ["dessert"], drink: ["drink"] };
const EXTRA_ROLES: Record<Constraints["style"], MealRole[]> = { meal: ["starter", "side", "dessert", "drink"], snack: ["drink"], dessert: ["drink"], drink: [] };
const KEEP = 60;

export function planKitchen(k: Kitchen, c: Constraints): Bundle[] {
  const cap = c.budget ?? Infinity;
  const quote = (lines: Line[]) => priceOrder({ subtotal: lines.reduce((a, l) => a + l.item.price * l.quantity, 0), rules: k.rules, km: k.km });
  const byScore = (a: Candidate, b: Candidate) => b.score - a.score || a.price - b.price || a.menuItemId.localeCompare(b.menuItemId);
  const usable = k.items.filter((i) => i.maxQty > 0 && i.price <= cap);
  const carbs = usable.filter((i) => i.role === "bread" || i.role === "rice").sort(byScore);
  const allLeads = usable.filter((i) => i.lead && LEAD_ROLES[c.style].includes(i.role) && (i.role !== "curry" || carbs.length > 0));
  // Best-scoring dishes, plus the cheapest ones so tight budgets are not missed.
  const leads = [...new Set([...[...allLeads].sort(byScore).slice(0, 9), ...[...allLeads].sort((a, b) => a.price / a.serves - b.price / b.serves).slice(0, 3)])];
  const extras = usable.filter((i) => EXTRA_ROLES[c.style].includes(i.role)).sort((a, b) => Number(b.wanted) - Number(a.wanted) || byScore(a, b)).slice(0, 7);

  // 1. Ways to feed everyone with up to three different dishes.
  const cores: Line[][] = [];
  const walk = (from: number, left: number, picked: Line[], spent: number) => {
    if (left <= 0) return void cores.push(picked);
    if (picked.length === 3) return;
    for (let i = from; i < leads.length; i++) {
      const item = leads[i];
      const most = Math.min(item.maxQty, Math.ceil(left / item.serves));
      for (let q = 1; q <= most; q++) {
        const cost = spent + item.price * q;
        if (cost > cap) break;
        walk(i + 1, left - item.serves * q, [...picked, { item, quantity: q }], cost);
      }
    }
  };
  walk(0, c.people, [], 0);

  // 2. Curries need bread or rice for the people eating them.
  const plans: Line[][] = cores.flatMap((core) => {
    const eaters = Math.min(c.people, core.filter((l) => l.item.role === "curry").reduce((a, l) => a + l.item.serves * l.quantity, 0));
    if (!eaters) return [core];
    const out: Line[][] = [];
    for (const carb of carbs) for (const each of carb.role === "bread" ? [2, 1] : [1]) {
      const quantity = Math.ceil((eaters * each) / carb.serves);
      if (quantity <= carb.maxQty) out.push([...core, { item: carb, quantity }]);
    }
    return out;
  });

  const finish = (lines: Line[]): Bundle | null => {
    const totals = quote(lines);
    if (totals.total > cap || totals.subtotal < k.rules.minOrder) return null;
    if (c.needWanted && !lines.some((l) => l.item.wanted)) return null;
    if (c.needSpicy && !lines.some((l) => l.item.lead && l.item.spice >= 2)) return null;
    return { kitchen: k, lines, totals, score: rate(lines, totals, k, c), servings: servings(lines) };
  };

  // 3. Keep the strongest and the cheapest partial plans, then try extras on each.
  const rated = plans.map((lines) => ({ lines, totals: quote(lines) })).filter((p) => p.totals.total <= cap).map((p) => ({ ...p, score: rate(p.lines, p.totals, k, c) }));
  const short = [...new Set([...[...rated].sort((a, b) => b.score - a.score).slice(0, KEEP), ...[...rated].sort((a, b) => a.totals.total - b.totals.total).slice(0, 10)])];
  const bundles: Bundle[] = [];
  for (const { lines } of short) {
    const add = (from: number, current: Line[], kinds: number) => {
      const done = finish(current);
      if (done) bundles.push(done);
      if (kinds === 3) return;
      for (let i = from; i < extras.length; i++) {
        const item = extras[i];
        for (const quantity of new Set([Math.ceil(c.people / item.serves), 1])) {
          if (quantity > item.maxQty) continue;
          const next = [...current, { item, quantity }];
          if (quote(next).total <= cap) add(i + 1, next, kinds + 1);
        }
      }
    };
    add(0, lines, 0);
  }
  return bundles.sort(compare);
}

const compare = (a: Bundle, b: Bundle) => b.score - a.score || a.totals.total - b.totals.total || key(a).localeCompare(key(b));
const key = (b: Bundle) => b.lines.map((l) => `${l.item.menuItemId}x${l.quantity}`).sort().join("|");
const isLead = (l: Line) => ["main", "curry", "starter", "dessert", "drink", "side"].includes(l.item.role) && l.item.lead;
const servings = (lines: Line[]) => {
  const mains = lines.filter((l) => l.item.role === "main" || l.item.role === "curry");
  return (mains.length ? mains : lines).reduce((a, l) => a + l.item.serves * l.quantity, 0);
};

function rate(lines: Line[], totals: Totals, k: Kitchen, c: Constraints) {
  const leads = lines.filter((l) => (c.style === "meal" ? l.item.role === "main" || l.item.role === "curry" : isLead(l)));
  const others = lines.filter((l) => !leads.includes(l));
  const mean = (ls: Line[]) => (ls.length ? ls.reduce((a, l) => a + l.item.score * l.quantity, 0) / ls.reduce((a, l) => a + l.quantity, 0) : 0);
  // Using the budget well is good up to about 90%; there is no prize for spending the last rupee.
  const use = c.budget ? Math.min(1, totals.total / c.budget / 0.9) : totals.total <= c.typical ? totals.total / c.typical : Math.max(-1, 1 - (2 * (totals.total - c.typical)) / c.typical);
  const kinds = new Set(others.map((l) => (l.item.role === "bread" || l.item.role === "rice" ? "carb" : l.item.role))).size;
  const over = Math.max(0, servings(lines) - c.people);
  return 0.5 * mean(leads) + 0.12 * mean(others) + 0.14 * use + 0.1 * Math.min(1, kinds / 2) + 0.05 * Number(c.people > 1 && new Set(leads.map((l) => l.item.menuItemId)).size > 1)
    + 0.08 * Math.max(0, (k.rating - 3) / 2) + 0.05 * Math.max(0, 1 - k.etaMinutes / 60) + 0.03 * Number(lines.some((l) => l.item.surplusOfferId)) - 0.06 * over
    - 0.04 * others.filter((l) => l.item.role === "drink" || l.item.role === "dessert").reduce((a, l) => a + Math.max(0, l.quantity - c.people), 0);
}

/** Best plan per kitchen first, then runner-up plans that differ in their main dish. */
export function planMeals(kitchens: Kitchen[], c: Constraints, want = 3): Bundle[] {
  const each = kitchens.map((k) => planKitchen(k, c)).filter((b) => b.length);
  const firsts = each.map((b) => b[0]).sort(compare);
  const mains = (b: Bundle) => b.lines.filter((l) => l.item.lead).map((l) => l.item.menuItemId).sort().join();
  const seconds = each.flatMap((b) => { const alt = b.find((x) => mains(x) !== mains(b[0])); return alt ? [alt] : []; }).sort(compare);
  return [...firsts, ...seconds].slice(0, want);
}

/** The least anyone could spend and still meet the other constraints. Used to explain a budget that cannot work. */
export function cheapestPlan(kitchens: Kitchen[], c: Constraints): Bundle | null {
  const free = { ...c, budget: null };
  return kitchens.flatMap((k) => planKitchen({ ...k, items: [...k.items].sort((a, b) => a.price - b.price) }, free)).sort((a, b) => a.totals.total - b.totals.total)[0] ?? null;
}

import type { DietPref } from "./catalog";

/** Explainable weighted score. Each signal is 0..1 and names the reason shown to the customer. */
export const WEIGHTS = { cuisine: 0.2, similar: 0.18, favorite: 0.12, time: 0.12, budget: 0.12, rating: 0.14, popular: 0.12 } as const;

export type Daypart = "breakfast" | "lunch" | "snack" | "dinner" | "late";
export const daypart = (hour: number): Daypart => (hour < 5 ? "late" : hour < 11 ? "breakfast" : hour < 16 ? "lunch" : hour < 19 ? "snack" : hour < 23 ? "dinner" : "late");
const DAYPART_REASON: Record<Daypart, string> = { breakfast: "Popular at breakfast", lunch: "Popular at lunchtime", snack: "Popular in the evening", dinner: "Popular at dinner", late: "Popular late at night" };

export type TasteProfile = {
  diet: DietPref; cuisines: string[]; budget: number | null; spice: number | null;
  orderedItems: Set<string>; orderedCuisines: Map<string, number>; favoriteItems: Set<string>; favoriteRestaurants: Set<string>;
};
export const newcomer: TasteProfile = { diet: "any", cuisines: [], budget: null, spice: null, orderedItems: new Set(), orderedCuisines: new Map(), favoriteItems: new Set(), favoriteRestaurants: new Set() };

export type Scorable = { id: string; restaurantId: string; cuisine: string; price: number; serves: number; soldCount: number };
export type Signals = { rating: number; maxSold: number; daypartShare: number; daypart: Daypart };

export function scoreItem(item: Scorable, p: TasteProfile, s: Signals): { score: number; reasons: string[] } {
  const perPerson = item.price / item.serves;
  const orders = [...p.orderedCuisines.values()].reduce((a, b) => a + b, 0);
  const parts: [keyof typeof WEIGHTS, number, string | null][] = [
    ["favorite", p.favoriteItems.has(item.id) ? 1 : p.favoriteRestaurants.has(item.restaurantId) ? 0.7 : 0, p.favoriteItems.has(item.id) ? "One of your favourites" : "From a restaurant you love"],
    ["cuisine", p.cuisines.includes(item.cuisine) ? 1 : 0, "Matches your favourite cuisine"],
    ["similar", p.orderedItems.has(item.id) ? 1 : orders ? Math.min(1, ((p.orderedCuisines.get(item.cuisine) ?? 0) / orders) * 1.5) : 0, p.orderedItems.has(item.id) ? "You have ordered this before" : "Similar to your previous orders"],
    ["budget", p.budget ? (perPerson <= p.budget ? 1 : Math.max(0, 1 - (perPerson - p.budget) / p.budget)) : 0.5, p.budget && perPerson <= p.budget ? "Within your usual budget" : null],
    ["time", Math.min(1, s.daypartShare), DAYPART_REASON[s.daypart]],
    ["popular", s.maxSold ? Math.sqrt(item.soldCount / s.maxSold) : 0, "A crowd favourite"],
    ["rating", Math.max(0, Math.min(1, (s.rating - 3) / 2)), "Highly rated kitchen"],
  ];
  const score = parts.reduce((a, [k, v]) => a + WEIGHTS[k] * v, 0);
  const reasons = parts.filter(([, v, r]) => r && v >= 0.6).map(([k, v, r]) => [WEIGHTS[k] * v, r!] as const).sort((a, b) => b[0] - a[0]).map(([, r]) => r);
  return { score, reasons: reasons.slice(0, 3) };
}

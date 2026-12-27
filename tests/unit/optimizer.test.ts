import { describe, expect, it } from "vitest";
import { cheapestPlan, planKitchen, planMeals, type Candidate, type Constraints, type Kitchen } from "@/lib/optimizer";

const dish = (name: string, role: Candidate["role"], price: number, over: Partial<Candidate> = {}): Candidate => ({ menuItemId: name, surplusOfferId: null, name, role, price, serves: 1, spice: 1, maxQty: 20, score: 0.6, lead: true, wanted: false, optionIds: [], reasons: [], ...over });
const kitchen = (items: Candidate[], over: Partial<Kitchen> = {}): Kitchen => ({ restaurantId: "k", name: "Kitchen", rules: { baseDeliveryFee: 2900, freeDeliveryAbove: null, minOrder: 9900 }, km: 2, etaMinutes: 30, rating: 4.2, items, ...over });
const want = (over: Partial<Constraints> = {}): Constraints => ({ budget: 50000, typical: 50000, people: 2, style: "meal", needWanted: false, needSpicy: false, ...over });
const menu = [dish("Curry", "curry", 18900, { serves: 2 }), dish("Naan", "bread", 4500), dish("Rice", "rice", 9900), dish("Thali", "main", 19900), dish("Soup", "starter", 7900), dish("Kheer", "dessert", 8900), dish("Lassi", "drink", 6900)];

describe("meal budget optimiser", () => {
  it("keeps every plan inside the budget with fees and tax included", () => {
    for (const budget of [25000, 35000, 50000, 90000]) for (const b of planKitchen(kitchen(menu), want({ budget }))) expect(b.totals.total).toBeLessThanOrEqual(budget);
  });
  it("always feeds everyone", () => {
    for (const people of [1, 2, 4, 6]) {
      const [best] = planMeals([kitchen(menu)], want({ people, budget: 200_000 }));
      expect(best.servings).toBeGreaterThanOrEqual(people);
    }
  });
  it("never serves a curry without bread or rice", () => {
    for (const b of planKitchen(kitchen(menu), want())) if (b.lines.some((l) => l.item.role === "curry")) expect(b.lines.some((l) => ["bread", "rice"].includes(l.item.role))).toBe(true);
    expect(planKitchen(kitchen([menu[0]]), want())).toEqual([]);
  });
  it("respects stock", () => {
    for (const b of planKitchen(kitchen(menu.map((m) => ({ ...m, maxQty: 1 }))), want())) for (const l of b.lines) expect(l.quantity).toBe(1);
  });
  it("respects the restaurant's minimum order", () => {
    expect(planKitchen(kitchen([dish("Bun", "main", 5000)]), want({ people: 1 }))).toEqual([]);
  });
  it("includes the dish someone asked for, or returns nothing", () => {
    const items = menu.map((m) => (m.name === "Kheer" ? { ...m, wanted: true } : m));
    const plans = planKitchen(kitchen(items), want({ needWanted: true }));
    expect(plans.length).toBeGreaterThan(0);
    expect(plans.every((b) => b.lines.some((l) => l.item.name === "Kheer"))).toBe(true);
    expect(planKitchen(kitchen(menu), want({ needWanted: true }))).toEqual([]);
  });
  it("says what the least would cost when the budget cannot work", () => {
    expect(planMeals([kitchen(menu)], want({ budget: 10000 }))).toEqual([]);
    const least = cheapestPlan([kitchen(menu)], want({ budget: 10000 }))!;
    expect(least.lines.map((l) => l.item.name).sort()).toEqual(["Curry", "Naan"]);
  });
  it("gives the same answer every time and finishes quickly", () => {
    const big = Array.from({ length: 8 }, (_, n) => kitchen(Array.from({ length: 24 }, (_, i) => dish(`${n}-${i}`, (["main", "curry", "bread", "starter", "dessert", "drink"] as const)[i % 6], 6000 + i * 700, { score: (i % 7) / 7 })), { restaurantId: `k${n}` }));
    const start = performance.now();
    const a = planMeals(big, want({ people: 4, budget: 150_000 }));
    expect(performance.now() - start).toBeLessThan(3000);
    expect(planMeals(big, want({ people: 4, budget: 150_000 }))).toEqual(a);
  });
});

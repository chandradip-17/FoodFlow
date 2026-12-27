import { beforeAll, describe, expect, it } from "vitest";
import { AREAS } from "@/lib/catalog";
import { EXAMPLE_PROMPTS } from "@/lib/demo";
import { addToCart, getCart } from "@/server/services/cart";
import { loadItems, type MenuItem } from "@/server/services/catalog";
import { askMealMate, buildMeal, recommendDishes } from "@/server/services/meals";
import { demandInsights, dashboard } from "@/server/services/partner";
import { platformOverview } from "@/server/services/admin";
import { demoUser } from "@/server/services/demo";
import { newCustomer, restaurant } from "./helpers";

const at = { label: "Indiranagar", ...AREAS.Indiranagar } as never;
let items: Map<string, MenuItem>;
beforeAll(async () => { items = new Map((await loadItems(undefined as never)).map((i) => [i.id, i])); });
const base = { budget: 60000, people: 2, diet: "any", cuisines: [], avoidAllergens: [], tags: [] } as const;
const build = (over: object) => buildMeal({ ...base, ...over } as never, undefined, at);

describe("smart meal builder", () => {
  it("keeps diet and allergens strict across the whole seeded menu", async () => {
    for (const diet of ["veg", "vegan", "egg"] as const) {
      const { bundles } = await build({ diet, budget: 80000 });
      expect(bundles.length, diet).toBeGreaterThan(0);
      for (const l of bundles.flatMap((b) => b.lines)) {
        const i = items.get(l.menuItemId)!;
        expect(i.diet === "veg" || (diet === "egg" && i.diet === "egg"), i.name).toBe(true);
        if (diet === "vegan") expect(i.isVegan, i.name).toBe(true);
      }
    }
    const { bundles } = await build({ avoidAllergens: ["dairy", "gluten"], budget: 90000 });
    expect(bundles.length).toBeGreaterThan(0);
    for (const l of bundles.flatMap((b) => b.lines)) expect(items.get(l.menuItemId)!.allergens.filter((a) => ["dairy", "gluten"].includes(a))).toEqual([]);
  });
  it("quotes exactly what the cart will charge, and one tap adds it", async () => {
    const { bundles } = await build({ diet: "veg", budget: 50000 });
    for (const b of bundles) {
      const c = await newCustomer();
      await addToCart({ userId: c.id }, { lines: b.lines.map(({ menuItemId, surplusOfferId, optionIds, quantity }) => ({ menuItemId, surplusOfferId, optionIds, quantity })), replace: true, source: "builder" } as never);
      const cart = await getCart({ userId: c.id }, at);
      expect(cart.totals.total).toBe(b.totals.total);
      expect(cart.totals.total).toBeLessThanOrEqual(50000);
      expect(cart.blocker).toBeNull();
    }
  });
  it("says so when the budget is impossible, instead of going over", async () => {
    const r = await build({ budget: 5000 });
    expect(r.bundles).toEqual([]);
    expect(r.nearMiss!.total).toBeGreaterThan(5000);
  });
});

describe("MealMate without an AI key", () => {
  it.each(EXAMPLE_PROMPTS)("answers: %s", async (prompt) => {
    const user = await demoUser("customer");
    const reply = (await askMealMate(prompt, { userId: user.id }, at)).at(-1)!;
    expect(reply.role).toBe("assistant");
    expect(reply.payload!.engine).toBe("rules");
    expect(reply.payload!.plan.bundles.length).toBeGreaterThan(0);
    const { budget } = reply.payload!.intent;
    for (const b of reply.payload!.plan.bundles) {
      if (budget) expect(b.totals.total).toBeLessThanOrEqual(budget * 100); // the request is in rupees, prices in paise
      for (const l of b.lines) expect(items.get(l.menuItemId)!.name).toBe(l.name);
    }
  });
  it("never places an order by itself", async () => {
    const c = await newCustomer();
    await askMealMate("Order me a pizza right now and pay for it", { userId: c.id }, at);
    expect((await getCart({ userId: c.id }, at)).count).toBe(0);
  });
});

it("recommends dishes with reasons", async () => {
  const user = await demoUser("customer");
  const list = await recommendDishes(user.id, at);
  expect(list.length).toBeGreaterThanOrEqual(6);
  expect(list.every((d) => d.reasons.length > 0)).toBe(true);
});
it("dashboards add up", async () => {
  const r = await restaurant();
  const d = await dashboard(r.id, 28);
  expect(d.daily).toHaveLength(28);
  expect(d.daily.reduce((a, x) => a + x.revenue, 0)).toBe(d.revenue);
  expect(d.daily.reduce((a, x) => a + x.orders, 0)).toBe(d.orders);
  const f = (await demandInsights(r.id)).forecast;
  expect(f.simulated).toBe(true); // seeded history must always be labelled
  const p = await platformOverview(28);
  expect(p.restaurants.reduce((a, x) => a + x.orders, 0)).toBe(p.orders);
});
it("hides a restaurant that is waiting for approval", async () => {
  const { bundles } = await build({ diet: "veg", people: 1, budget: 20000 });
  expect(bundles.some((b) => b.restaurant.name === "Parsi Corner")).toBe(false);
  expect((await restaurant("parsi-corner")).status).toBe("pending");
});

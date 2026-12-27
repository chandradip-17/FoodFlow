import { describe, expect, it } from "vitest";
import { dietAllows } from "@/lib/catalog";
import { parseIntent } from "@/lib/intent";
import { canTransition, LIFECYCLE, ORDER_STATUSES, type ActorRole, type OrderStatus } from "@/lib/order-status";
import { sign, verifySignature } from "@/server/payments/signature";

describe("order status transitions", () => {
  // The complete list. Any pair missing here must be refused, for every role.
  const allowed: [OrderStatus, OrderStatus, ActorRole[]][] = [
    ["pending_payment", "placed", ["system"]], ["pending_payment", "cancelled", ["customer", "system", "admin"]],
    ["placed", "confirmed", ["restaurant"]], ["placed", "rejected", ["restaurant"]], ["placed", "cancelled", ["customer", "admin"]],
    ["confirmed", "preparing", ["restaurant"]], ["confirmed", "cancelled", ["admin"]],
    ["preparing", "ready", ["restaurant"]], ["preparing", "cancelled", ["admin"]],
    ["ready", "out_for_delivery", ["delivery"]], ["ready", "cancelled", ["admin"]], ["out_for_delivery", "delivered", ["delivery"]],
  ];
  it("allows exactly these moves for exactly these roles", () => {
    for (const from of ORDER_STATUSES) for (const to of ORDER_STATUSES) for (const role of ["customer", "restaurant", "delivery", "admin", "system"] as const) {
      const expected = allowed.some(([f, t, r]) => f === from && t === to && r.includes(role));
      expect(canTransition(from, to, role), `${role}: ${from} to ${to}`).toBe(expected);
    }
  });
  it("has a complete path from placed to delivered", () => {
    for (let i = 1; i < LIFECYCLE.length; i++) expect(allowed.some(([f, t]) => f === LIFECYCLE[i - 1] && t === LIFECYCLE[i])).toBe(true);
  });
});

describe("dietary rules", () => {
  const veg = { diet: "veg", isVegan: false } as const, vegan = { diet: "veg", isVegan: true } as const, egg = { diet: "egg", isVegan: false } as const, meat = { diet: "non_veg", isVegan: false } as const;
  it.each([["any", [true, true, true, true]], ["egg", [true, true, true, false]], ["veg", [true, true, false, false]], ["vegan", [false, true, false, false]]] as const)("%s", (pref, expected) => {
    expect([veg, vegan, egg, meat].map((d) => dietAllows(pref, d))).toEqual(expected);
  });
});

describe("understanding a request without AI", () => {
  it("reads the headline demo prompt", () => expect(parseIntent("Find me a vegetarian dinner for two under ₹500.")).toMatchObject({ diet: "veg", people: 2, budget: 500, mealTime: "dinner" }));
  it("reads budgets written in different ways", () => {
    for (const text of ["I have Rs 250", "under 250 rupees", "budget of ₹250", "₹250 only"]) expect(parseIntent(text).budget, text).toBe(250);
  });
  it("reads time, spice, protein and group size", () => {
    expect(parseIntent("A quick meal that can arrive in 25 minutes").maxMinutes).toBe(25);
    expect(parseIntent("Something spicy but not too oily")).toMatchObject({ spice: 3, tags: ["low-oil"] });
    expect(parseIntent("Suggest a high-protein lunch under ₹300")).toMatchObject({ tags: ["high-protein"], budget: 300 });
    expect(parseIntent("Build a meal for three people under ₹700")).toMatchObject({ people: 3, budget: 700 });
  });
  it("carries earlier constraints into a follow-up", () => {
    const first = parseIntent("vegetarian dinner for two under ₹500");
    expect(parseIntent("make it cheaper", first)).toMatchObject({ diet: "veg", people: 2, cheaper: true });
  });
});

describe("payment signatures", () => {
  const body = '{"event":"payment.captured"}';
  it("accepts only an untampered body signed with the right secret", () => {
    const good = sign(body, "secret");
    expect(verifySignature(body, good, "secret")).toBe(true);
    expect(verifySignature(body + " ", good, "secret")).toBe(false);
    expect(verifySignature(body, good, "other")).toBe(false);
    expect(verifySignature(body, "", "secret")).toBe(false);
    expect(verifySignature(body, "é".repeat(64), "secret")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { couponProblem, deliveryFee, priceOrder, type CouponContext, type CouponRule } from "@/lib/pricing";

const rules = { baseDeliveryFee: 2900, freeDeliveryAbove: 39900, minOrder: 14900 };
const coupon = (over: Partial<CouponRule> = {}): CouponRule => ({ code: "TEST", kind: "percent", value: 20, maxDiscount: 8000, minOrder: 19900, restaurantId: null, firstOrderOnly: false, usageLimit: null, perUserLimit: null, usedCount: 0, endsAt: null, isActive: true, ...over });
const ctx = (over: Partial<CouponContext> = {}): CouponContext => ({ subtotal: 30000, restaurantId: "r1", userOrders: 0, userRedemptions: 0, signedIn: true, now: new Date("2026-01-01T12:00:00Z"), ...over });

describe("cart totals", () => {
  it("adds food, delivery and 5% GST in whole paise", () => {
    expect(priceOrder({ subtotal: 30000, rules, km: 2 })).toEqual({ subtotal: 30000, discount: 0, deliveryFee: 2900, tax: 1500, total: 34400 });
  });
  it("charges GST on the discounted food price, rounded to the rupee", () => {
    const t = priceOrder({ subtotal: 30000, rules, km: 2, coupon: coupon() });
    expect(t).toEqual({ subtotal: 30000, discount: 6000, deliveryFee: 2900, tax: 1200, total: 28100 });
  });
  it("charges for each started kilometre past three", () => {
    expect(deliveryFee(rules, 3, 20000)).toBe(2900);
    expect(deliveryFee(rules, 3.1, 20000)).toBe(3500);
    expect(deliveryFee(rules, 5.5, 20000)).toBe(4700);
  });
  it("delivers free from the threshold, not a paisa before", () => {
    expect(deliveryFee(rules, 9, 39900)).toBe(0);
    expect(deliveryFee(rules, 1, 39899)).toBe(2900);
  });
  it("always sums to the total and never goes negative", () => {
    for (let subtotal = 100; subtotal < 120_000; subtotal += 3_701) for (const c of [null, coupon(), coupon({ kind: "flat", value: 50_000 }), coupon({ kind: "free_delivery", value: 0 })]) {
      const t = priceOrder({ subtotal, rules, km: 6, coupon: c });
      expect(t.total).toBe(t.subtotal - t.discount + t.deliveryFee + t.tax);
      expect(t.discount).toBeLessThanOrEqual(t.subtotal);
      expect(t.total).toBeGreaterThanOrEqual(0);
      expect(Object.values(t).every(Number.isInteger)).toBe(true);
    }
  });
});

describe("coupons", () => {
  it("caps a percentage and a flat amount", () => {
    expect(priceOrder({ subtotal: 90000, rules, km: 1, coupon: coupon() }).discount).toBe(8000);
    expect(priceOrder({ subtotal: 5000, rules, km: 1, coupon: coupon({ kind: "flat", value: 7500 }) }).discount).toBe(5000);
  });
  it("free delivery removes the fee and nothing else", () => {
    expect(priceOrder({ subtotal: 20000, rules, km: 8, coupon: coupon({ kind: "free_delivery" }) })).toMatchObject({ discount: 0, deliveryFee: 0, total: 21000 });
  });
  it.each<[string, Partial<CouponRule>, Partial<CouponContext>, RegExp | null]>([
    ["valid", {}, {}, null],
    ["switched off", { isActive: false }, {}, /no longer active/],
    ["expired", { endsAt: new Date("2025-12-31") }, {}, /expired/],
    ["ends exactly now", { endsAt: new Date("2026-01-01T12:00:00Z") }, {}, /expired/],
    ["another restaurant", { restaurantId: "r2" }, {}, /different restaurant/],
    ["below minimum", {}, { subtotal: 19800 }, /Add ₹1 more/],
    ["exactly at minimum", {}, { subtotal: 19900 }, null],
    ["fully claimed", { usageLimit: 5, usedCount: 5 }, {}, /fully claimed/],
    ["guest with a per-person limit", { perUserLimit: 1 }, { signedIn: false }, /Sign in/],
    ["not a first order", { firstOrderOnly: true }, { userOrders: 1 }, /first order/],
    ["used already", { perUserLimit: 1 }, { userRedemptions: 1 }, /already used/],
  ])("%s", (_name, rule, context, expected) => {
    const problem = couponProblem(coupon(rule), ctx(context));
    if (expected) expect(problem).toMatch(expected); else expect(problem).toBeNull();
  });
});

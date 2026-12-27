/** The one place totals are calculated. Pure, integer paise, shared by cart, checkout, optimiser and seed. */
export const GST_RATE = 0.05;
export const FREE_KM = 3;
export const PER_KM = 600; // ₹6 for each km past the first 3

export type FeeRules = { baseDeliveryFee: number; freeDeliveryAbove: number | null; minOrder: number };
export type CouponRule = {
  code: string; kind: "percent" | "flat" | "free_delivery"; value: number; maxDiscount: number | null; minOrder: number;
  restaurantId: string | null; firstOrderOnly: boolean; usageLimit: number | null; perUserLimit: number | null;
  usedCount: number; endsAt: Date | null; isActive: boolean;
};
export type CouponContext = { subtotal: number; restaurantId: string; userOrders: number; userRedemptions: number; signedIn: boolean; now: Date };
export type Totals = { subtotal: number; discount: number; deliveryFee: number; tax: number; total: number };

const wholeRupee = (paise: number) => Math.round(paise / 100) * 100;

export function deliveryFee(rules: FeeRules, km: number, subtotal: number) {
  if (rules.freeDeliveryAbove != null && subtotal >= rules.freeDeliveryAbove) return 0;
  return rules.baseDeliveryFee + Math.max(0, Math.ceil(km - FREE_KM)) * PER_KM;
}

/** Null when the coupon applies, otherwise the reason to show the customer. */
export function couponProblem(c: CouponRule, ctx: CouponContext): string | null {
  const need = (paise: number) => `₹${Math.ceil(paise / 100)}`;
  if (!c.isActive) return "This coupon is no longer active.";
  if (c.endsAt && c.endsAt <= ctx.now) return "This coupon has expired.";
  if (c.restaurantId && c.restaurantId !== ctx.restaurantId) return "This coupon is for a different restaurant.";
  if (ctx.subtotal < c.minOrder) return `Add ${need(c.minOrder - ctx.subtotal)} more to use ${c.code}.`;
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return "This coupon has been fully claimed.";
  if ((c.firstOrderOnly || c.perUserLimit != null) && !ctx.signedIn) return `Sign in to use ${c.code}.`;
  if (c.firstOrderOnly && ctx.userOrders > 0) return `${c.code} is only for your first order.`;
  if (c.perUserLimit != null && ctx.userRedemptions >= c.perUserLimit) return `You have already used ${c.code}.`;
  return null;
}

/** `coupon` must already have passed couponProblem(). GST is charged on food after discount, rounded to the rupee. */
export function priceOrder(input: { subtotal: number; rules: FeeRules; km: number; coupon?: CouponRule | null }): Totals {
  const { subtotal, rules, km, coupon } = input;
  let fee = deliveryFee(rules, km, subtotal);
  let discount = 0;
  if (coupon?.kind === "free_delivery") fee = 0;
  if (coupon?.kind === "flat") discount = Math.min(coupon.value, subtotal);
  if (coupon?.kind === "percent") {
    discount = Math.floor((subtotal * coupon.value) / 10_000) * 100;
    if (coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
  }
  const tax = wholeRupee((subtotal - discount) * GST_RATE);
  return { subtotal, discount, deliveryFee: fee, tax, total: subtotal - discount + fee + tax };
}

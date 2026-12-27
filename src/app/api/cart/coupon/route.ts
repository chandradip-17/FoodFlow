import { body, clientIp, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { getOwner } from "@/server/auth/session";
import { getCart, setCoupon } from "@/server/services/cart";
import { getLocation } from "@/server/services/location";
import { couponApplySchema } from "@/lib/schemas";

export const PUT = route(async (req) => {
  const { code } = await body(req, couponApplySchema);
  await rateLimit(`coupon:${clientIp(req)}`, 30, 600); // slows down guessing codes
  const [owner, at] = [await getOwner(), await getLocation()];
  await setCoupon(owner, code || null, at);
  return getCart(owner, at);
});

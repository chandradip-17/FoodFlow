import { body, route } from "@/server/http";
import { ensureOwner, getOwner } from "@/server/auth/session";
import { addToCart, clearCart, getCart, setQuantity } from "@/server/services/cart";
import { getLocation } from "@/server/services/location";
import { addToCartSchema, cartPatchSchema } from "@/lib/schemas";

const current = async () => getCart(await getOwner(), await getLocation());

export const GET = route(current);
export const POST = route(async (req) => {
  const input = await body(req, addToCartSchema);
  const owner = await ensureOwner();
  await addToCart(owner, input);
  return getCart(owner, await getLocation());
});
export const PATCH = route(async (req) => {
  const { itemId, quantity } = await body(req, cartPatchSchema);
  await setQuantity(await getOwner(), itemId, quantity);
  return current();
});
export const DELETE = route(async () => {
  await clearCart(await getOwner());
  return current();
});

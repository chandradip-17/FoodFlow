import { and, eq } from "drizzle-orm";
import { getDb } from "@/server/db";
import * as s from "@/server/db/schema";
import { register } from "@/server/auth/service";
import { addAddress, listAddresses } from "@/server/services/account";
import { addToCart, getCart } from "@/server/services/cart";
import { placeOrder } from "@/server/services/orders";
import { demoUser } from "@/server/services/demo";
import { AREAS } from "@/lib/catalog";

export { s, getDb };
let n = 0;
/** A brand-new customer with an address close to Saffron Lane. */
export async function newCustomer() {
  const { id } = await register({ role: "customer", email: `t${++n}-${Date.now()}@example.test`, password: "correct horse", fullName: `Tester ${n}` });
  const [r] = await (await getDb()).select().from(s.restaurants).where(eq(s.restaurants.slug, "saffron-lane"));
  await addAddress(id, { label: "Home", line1: "12 Test Street", landmark: "", area: r.area as keyof typeof AREAS, pincode: "560038", isDefault: true } as never);
  const [address] = await listAddresses(id);
  return { id, address };
}
export async function restaurant(slug = "saffron-lane") { return (await (await getDb()).select().from(s.restaurants).where(eq(s.restaurants.slug, slug)))[0]; }
export async function dish(name: string) {
  const [row] = await (await getDb()).select({ i: s.menuItems, stock: s.inventory.quantity }).from(s.menuItems).innerJoin(s.inventory, eq(s.inventory.menuItemId, s.menuItems.id)).where(eq(s.menuItems.name, name));
  if (!row) throw new Error(`No dish called ${name}`);
  return { ...row.i, stock: row.stock };
}
export const setStock = async (menuItemId: string, quantity: number) => (await getDb()).update(s.inventory).set({ quantity }).where(eq(s.inventory.menuItemId, menuItemId));
export const fill = (userId: string, menuItemId: string, quantity = 1, over = {}) => addToCart({ userId }, { lines: [{ menuItemId, quantity, optionIds: [], ...over }], replace: false, source: "menu" } as never);
export async function order(c: Awaited<ReturnType<typeof newCustomer>>, over: Record<string, unknown> = {}) {
  const cart = await getCart({ userId: c.id }, c.address);
  return placeOrder(c.id, { addressId: c.address.id, paymentMethod: "cod", contactless: false, noCutlery: true, idempotencyKey: crypto.randomUUID(), expectedTotal: cart.totals.total, ...over } as never);
}
export const owner = async (slug = "saffron-lane") => {
  const r = await restaurant(slug);
  const [staff] = await (await getDb()).select().from(s.restaurantStaff).where(eq(s.restaurantStaff.restaurantId, r.id));
  return { id: staff.userId, role: "restaurant" as const };
};
export const rider = async () => ({ id: (await demoUser("delivery")).id, role: "delivery" as const });
export const assignmentFor = async (orderId: string, partnerId: string) => (await (await getDb()).select().from(s.deliveryAssignments).where(and(eq(s.deliveryAssignments.orderId, orderId), eq(s.deliveryAssignments.partnerId, partnerId))))[0];
export const code = async (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code ?? String(e));

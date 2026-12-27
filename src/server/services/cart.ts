import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import { getDb, type Db, type Tx } from "../db";
import * as s from "../db/schema";
import { AppError, conflict, notFound } from "../errors";
import type { Owner } from "../auth/session";
import { loadItems, type MenuItem } from "./catalog";
import type { addToCartSchema } from "@/lib/schemas";
import { MAX_DELIVERY_KM, roadKm, travelMinutes, type Point } from "@/lib/geo";
import { couponProblem, priceOrder, type Totals } from "@/lib/pricing";

export type CartLine = {
  id: string; menuItemId: string; name: string; image: string | null; diet: "veg" | "egg" | "non_veg"; category: string; categoryId: string; quantity: number;
  unitPrice: number; listPrice: number; options: { id: string; name: string; group: string; priceDelta: number }[]; instructions: string | null;
  surplusOfferId: string | null; issue: string | null;
};
export type CartView = {
  id: string | null; source: string; count: number; lines: CartLine[];
  restaurant: { id: string; slug: string; name: string; image: string; isOpen: boolean; prepMinutes: number } | null;
  totals: Totals; coupon: { code: string; applied: boolean; message: string | null } | null;
  minOrder: number; minOrderGap: number; freeDeliveryGap: number | null; etaMinutes: number; km: number; blocker: string | null;
};

const ownedBy = (o: Owner) => (o.userId ? eq(s.carts.userId, o.userId) : eq(s.carts.guestToken, o.guestToken!));

/** Throws unless every option belongs to this item and each group's min/max is met. */
export function resolveOptions(item: Pick<MenuItem, "groups" | "name">, optionIds: string[]) {
  const wanted = new Set(optionIds);
  const chosen: CartLine["options"] = [];
  for (const g of item.groups) {
    const picks = g.options.filter((o) => wanted.delete(o.id));
    if (picks.length < g.minSelect) throw new AppError(400, "options", `Choose ${g.minSelect === 1 ? "an option" : `${g.minSelect} options`} for ${g.name.toLowerCase()}.`);
    if (picks.length > g.maxSelect) throw new AppError(400, "options", `Choose at most ${g.maxSelect} for ${g.name.toLowerCase()}.`);
    chosen.push(...picks.map((p) => ({ id: p.id, name: p.name, group: g.name, priceDelta: p.priceDelta })));
  }
  if (wanted.size) throw new AppError(400, "options", `Some choices for ${item.name} are no longer offered.`);
  return chosen;
}
export const defaultOptions = (item: Pick<MenuItem, "groups">) => item.groups.flatMap((g) => (g.minSelect > 0 ? g.options.filter((o) => o.isDefault).slice(0, g.maxSelect).map((o) => o.id) : []));

function toLine(row: typeof s.cartItems.$inferSelect, item: MenuItem | undefined, category: string): CartLine {
  let issue: string | null = null;
  let options: CartLine["options"] = [];
  if (!item || !item.isAvailable) issue = "No longer available";
  else {
    try { options = resolveOptions(item, row.optionIds); } catch (e) { issue = (e as Error).message; }
    const offer = row.surplusOfferId ? (item.surplus?.id === row.surplusOfferId ? item.surplus : null) : undefined;
    if (offer === null) issue = "This surplus offer has ended";
    else if (offer && offer.left < row.quantity) issue = `Only ${offer.left} surplus portions left`;
    else if (!row.surplusOfferId && item.stock < row.quantity) issue = item.stock ? `Only ${item.stock} left` : "Sold out";
  }
  const extras = options.reduce((a, o) => a + o.priceDelta, 0);
  const base = row.surplusOfferId && item?.surplus?.id === row.surplusOfferId ? item.surplus.price : item?.price ?? 0;
  return {
    id: row.id, menuItemId: row.menuItemId, name: item?.name ?? "Removed dish", image: item?.image ?? null, diet: item?.diet ?? "veg", category, categoryId: item?.categoryId ?? "",
    quantity: row.quantity, unitPrice: base + extras, listPrice: (item?.price ?? 0) + extras, options, instructions: row.instructions, surplusOfferId: row.surplusOfferId, issue,
  };
}

const emptyTotals: Totals = { subtotal: 0, discount: 0, deliveryFee: 0, tax: 0, total: 0 };
export const emptyCart: CartView = { id: null, source: "menu", count: 0, lines: [], restaurant: null, totals: emptyTotals, coupon: null, minOrder: 0, minOrderGap: 0, freeDeliveryGap: null, etaMinutes: 0, km: 0, blocker: null };

/** Recomputes everything from the database. Nothing about price is ever read from the client. */
export async function getCart(owner: Owner | null, at: Point): Promise<CartView> {
  if (!owner) return emptyCart;
  const db = await getDb();
  const [cart] = await db.select().from(s.carts).where(ownedBy(owner));
  if (!cart?.restaurantId) return emptyCart;
  const rows = await db.select().from(s.cartItems).where(eq(s.cartItems.cartId, cart.id)).orderBy(asc(s.cartItems.createdAt), asc(s.cartItems.id));
  if (!rows.length) return emptyCart;
  const [[r], items, categories] = await Promise.all([
    db.select().from(s.restaurants).where(eq(s.restaurants.id, cart.restaurantId)),
    loadItems(eq(s.menuItems.restaurantId, cart.restaurantId)),
    db.select().from(s.menuCategories).where(eq(s.menuCategories.restaurantId, cart.restaurantId)),
  ]);
  const lines = rows.map((row) => {
    const item = items.find((i) => i.id === row.menuItemId);
    return toLine(row, item, categories.find((c) => c.id === item?.categoryId)?.name ?? "Menu");
  });
  const subtotal = lines.reduce((a, l) => a + l.unitPrice * l.quantity, 0);
  const km = roadKm(r, at);

  let coupon: CartView["coupon"] = null;
  let rule: typeof s.coupons.$inferSelect | null = null;
  if (cart.couponCode) {
    const problem = await checkCoupon(db, cart.couponCode, owner.userId, subtotal, r.id);
    rule = problem.rule;
    coupon = { code: cart.couponCode, applied: !problem.message, message: problem.message };
  }
  const totals = priceOrder({ subtotal, rules: r, km, coupon: coupon?.applied ? rule : null });
  const minOrderGap = Math.max(0, r.minOrder - subtotal);
  const issue = lines.find((l) => l.issue);
  const blocker = r.status !== "approved" || !r.isOpen ? `${r.name} is not taking orders right now.`
    : km > MAX_DELIVERY_KM ? `${r.name} does not deliver to this address.`
    : issue ? `${issue.name}: ${issue.issue}.` : minOrderGap ? `Add ₹${Math.ceil(minOrderGap / 100)} more to reach the minimum order.` : null;
  return {
    id: cart.id, source: cart.source, count: lines.reduce((a, l) => a + l.quantity, 0), lines, totals, coupon, minOrder: r.minOrder, minOrderGap,
    restaurant: { id: r.id, slug: r.slug, name: r.name, image: r.coverImage, isOpen: r.isOpen, prepMinutes: r.prepMinutes },
    freeDeliveryGap: r.freeDeliveryAbove && subtotal < r.freeDeliveryAbove && totals.deliveryFee > 0 ? r.freeDeliveryAbove - subtotal : null,
    etaMinutes: r.prepMinutes + travelMinutes(km), km, blocker,
  };
}

export async function checkCoupon(db: Db | Tx, code: string, userId: string | undefined, subtotal: number, restaurantId: string) {
  const [rule] = await db.select().from(s.coupons).where(eq(s.coupons.code, code));
  if (!rule) return { rule: null, message: "That coupon code does not exist." };
  let userOrders = 0, userRedemptions = 0;
  if (userId) {
    const [[a], [b]] = await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(s.orders).where(and(eq(s.orders.userId, userId), sql`${s.orders.status} not in ('cancelled', 'rejected')`)),
      db.select({ n: sql<number>`count(*)::int` }).from(s.couponRedemptions).where(and(eq(s.couponRedemptions.couponId, rule.id), eq(s.couponRedemptions.userId, userId))),
    ]);
    userOrders = a.n; userRedemptions = b.n;
  }
  return { rule, message: couponProblem(rule, { subtotal, restaurantId, userOrders, userRedemptions, signedIn: Boolean(userId), now: new Date() }) };
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

export async function addToCart(owner: Owner, input: z.infer<typeof addToCartSchema>) {
  const db = await getDb();
  const items = await loadItems(sql`${s.menuItems.id} in ${input.lines.map((l) => l.menuItemId)}`);
  const restaurantIds = new Set(items.map((i) => i.restaurantId));
  if (items.length !== new Set(input.lines.map((l) => l.menuItemId)).size) throw notFound("That dish");
  if (restaurantIds.size !== 1) throw new AppError(400, "one_restaurant", "An order can only include dishes from one restaurant.");
  const restaurantId = [...restaurantIds][0];
  const [target] = await db.select().from(s.restaurants).where(eq(s.restaurants.id, restaurantId));
  if (target.status !== "approved" || !target.isOpen) throw conflict("closed", `${target.name} is not taking orders right now.`);

  await db.transaction(async (tx) => {
    await tx.insert(s.carts).values(owner.userId ? { userId: owner.userId } : { guestToken: owner.guestToken }).onConflictDoNothing();
    const [cart] = await tx.select().from(s.carts).where(ownedBy(owner)).for("update");
    let existing = await tx.select().from(s.cartItems).where(eq(s.cartItems.cartId, cart.id));
    if (existing.length && cart.restaurantId !== restaurantId) {
      if (!input.replace) {
        const [current] = await tx.select({ name: s.restaurants.name }).from(s.restaurants).where(eq(s.restaurants.id, cart.restaurantId!));
        throw conflict("different_restaurant", `Your cart has dishes from ${current.name}. Adding from ${target.name} will clear it, because each order goes to one kitchen.`, { current: current.name, next: target.name });
      }
      await tx.delete(s.cartItems).where(eq(s.cartItems.cartId, cart.id));
      existing = [];
    }
    for (const line of input.lines) {
      const item = items.find((i) => i.id === line.menuItemId)!;
      if (!item.isAvailable) throw conflict("unavailable", `${item.name} is not available right now.`);
      const optionIds = line.optionIds.length ? line.optionIds : defaultOptions(item);
      resolveOptions(item, optionIds);
      const offerId = line.surplusOfferId ?? null;
      if (offerId && item.surplus?.id !== offerId) throw conflict("offer_ended", `The surplus offer on ${item.name} has ended.`);
      const instructions = line.instructions || null;
      const match = existing.find((e) => e.menuItemId === item.id && e.surplusOfferId === offerId && e.instructions === instructions && sameSet(e.optionIds, optionIds));
      const inCart = existing.filter((e) => e.menuItemId === item.id && e.surplusOfferId === offerId).reduce((a, e) => a + e.quantity, 0);
      const available = offerId ? item.surplus!.left : item.stock;
      if (inCart + line.quantity > available) throw conflict("stock", available ? `Only ${available} of ${item.name} left${inCart ? `, and ${inCart} already in your cart` : ""}.` : `${item.name} is sold out.`);
      if (match) {
        if (match.quantity + line.quantity > 20) throw conflict("limit", "You can order up to 20 of one dish.");
        match.quantity += line.quantity;
        await tx.update(s.cartItems).set({ quantity: match.quantity }).where(eq(s.cartItems.id, match.id));
      } else {
        const [row] = await tx.insert(s.cartItems).values({ cartId: cart.id, menuItemId: item.id, surplusOfferId: offerId, quantity: line.quantity, optionIds, instructions }).returning();
        existing.push(row);
      }
    }
    await tx.update(s.carts).set({ restaurantId, source: input.source }).where(eq(s.carts.id, cart.id));
  });
}

async function cartIdOf(owner: Owner | null) {
  const [cart] = owner ? await (await getDb()).select({ id: s.carts.id }).from(s.carts).where(ownedBy(owner)) : [];
  if (!cart) throw notFound("Your cart");
  return cart.id;
}
export async function setQuantity(owner: Owner | null, itemId: string, quantity: number) {
  const db = await getDb();
  const mine = and(eq(s.cartItems.id, itemId), eq(s.cartItems.cartId, await cartIdOf(owner)));
  if (quantity === 0) return void (await db.delete(s.cartItems).where(mine));
  const [row] = await db.select({ offer: s.surplusOffers.quantityLeft, offerId: s.cartItems.surplusOfferId, stock: s.inventory.quantity, name: s.menuItems.name }).from(s.cartItems)
    .innerJoin(s.menuItems, eq(s.menuItems.id, s.cartItems.menuItemId)).leftJoin(s.inventory, eq(s.inventory.menuItemId, s.cartItems.menuItemId)).leftJoin(s.surplusOffers, eq(s.surplusOffers.id, s.cartItems.surplusOfferId)).where(mine);
  if (!row) throw notFound("That cart item");
  const available = (row.offerId ? row.offer : row.stock) ?? 0;
  if (quantity > available) throw conflict("stock", `Only ${available} of ${row.name} left.`);
  await db.update(s.cartItems).set({ quantity }).where(mine);
}
export async function clearCart(owner: Owner | null) {
  const db = await getDb();
  const id = await cartIdOf(owner);
  await db.delete(s.cartItems).where(eq(s.cartItems.cartId, id));
  await db.update(s.carts).set({ restaurantId: null, couponCode: null }).where(eq(s.carts.id, id));
}
export async function setCoupon(owner: Owner | null, code: string | null, at: Point) {
  const db = await getDb();
  const id = await cartIdOf(owner);
  if (code) {
    const cart = await getCart(owner, at);
    if (!cart.restaurant) throw conflict("empty", "Add something to your cart first.");
    const { message } = await checkCoupon(db, code, owner?.userId, cart.totals.subtotal, cart.restaurant.id);
    if (message) throw new AppError(400, "coupon", message);
  }
  await db.update(s.carts).set({ couponCode: code }).where(eq(s.carts.id, id));
}

/** On sign-in: keep the guest's cart if it has items, otherwise the saved one. */
export async function adoptGuestCart(guestToken: string, userId: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [guest] = await tx.select({ id: s.carts.id, n: sql<number>`(select count(*)::int from cart_items where cart_id = carts.id)` }).from(s.carts).where(eq(s.carts.guestToken, guestToken));
    if (guest?.n) {
      await tx.delete(s.carts).where(eq(s.carts.userId, userId));
      await tx.update(s.carts).set({ userId, guestToken: null }).where(eq(s.carts.id, guest.id));
    } else if (guest) await tx.delete(s.carts).where(eq(s.carts.id, guest.id));
    await tx.update(s.mealmateMessages).set({ userId, guestToken: null }).where(and(eq(s.mealmateMessages.guestToken, guestToken), isNull(s.mealmateMessages.userId)));
  });
}

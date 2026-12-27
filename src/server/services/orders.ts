import { and, asc, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { getDb, type Tx } from "../db";
import * as s from "../db/schema";
import { AppError, conflict, forbidden, notFound } from "../errors";
import { publish, type Topic } from "../events";
import { checkCoupon, getCart } from "./cart";
import { assignPartner, assignWaiting } from "./delivery";
import { notify } from "./notify";
import { openPayment, refundPayment } from "../payments";
import { orderCode, rupees } from "@/lib/format";
import { roadKm, travelMinutes } from "@/lib/geo";
import { canTransition, STATUS_LABEL, type ActorRole, type OrderStatus } from "@/lib/order-status";
import type { placeOrderSchema } from "@/lib/schemas";

type Order = typeof s.orders.$inferSelect;
export type Actor = { id: string | null; role: ActorRole; via?: "simulator" };

const topicsFor = (o: Order): Topic[] => [`user:${o.userId}`, `restaurant:${o.restaurantId}`, "admin"];
const staffOf = async (tx: Tx, restaurantId: string) => (await tx.select({ id: s.restaurantStaff.userId }).from(s.restaurantStaff).where(eq(s.restaurantStaff.restaurantId, restaurantId))).map((r) => r.id);

export async function placeOrder(userId: string, input: z.infer<typeof placeOrderSchema>) {
  const db = await getDb();
  await expireUnpaid();
  const [address] = await db.select().from(s.addresses).where(and(eq(s.addresses.id, input.addressId), eq(s.addresses.userId, userId)));
  if (!address) throw notFound("That address");
  const same = and(eq(s.orders.userId, userId), eq(s.orders.idempotencyKey, input.idempotencyKey));
  const [already] = await db.select().from(s.orders).where(same);
  if (already) return already;

  const cart = await getCart({ userId }, address);
  if (!cart.restaurant || !cart.id) {
    // A double click can land here after the first request emptied the cart.
    const [twin] = await db.select().from(s.orders).where(same);
    if (twin) return twin;
    throw conflict("empty", "Your cart is empty.");
  }
  if (cart.blocker) throw conflict("blocked", cart.blocker);
  if (cart.coupon && !cart.coupon.applied) throw conflict("coupon", cart.coupon.message ?? "That coupon no longer applies.");
  if (cart.totals.total !== input.expectedTotal) throw conflict("price_changed", `The total is now ${rupees(cart.totals.total)}. Review it and place the order again.`, { total: cart.totals.total });

  const provider = await openPayment(input.paymentMethod, cart.totals.total); // may call the gateway, so it stays outside the transaction
  return db.transaction(async (tx) => {
    const [locked] = await tx.select().from(s.carts).where(eq(s.carts.id, cart.id!)).for("update");
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(s.cartItems).where(eq(s.cartItems.cartId, cart.id!));
    const [twin] = await tx.select().from(s.orders).where(same);
    if (twin) return twin;
    if (!locked || n !== cart.lines.length) throw conflict("price_changed", "Your cart changed while ordering. Review it and try again.");

    let couponId: string | null = null;
    if (cart.coupon) {
      await tx.select({ id: s.coupons.id }).from(s.coupons).where(eq(s.coupons.code, cart.coupon.code)).for("update");
      const { rule, message } = await checkCoupon(tx, cart.coupon.code, userId, cart.totals.subtotal, cart.restaurant!.id);
      if (message) throw conflict("coupon", message);
      couponId = rule!.id;
    }

    // Conditional decrements make overselling impossible; sorted ids keep concurrent orders deadlock-free.
    const need = new Map<string, { offer: boolean; qty: number; name: string }>();
    for (const l of cart.lines) {
      const key = l.surplusOfferId ?? l.menuItemId;
      need.set(key, { offer: Boolean(l.surplusOfferId), name: l.name, qty: (need.get(key)?.qty ?? 0) + l.quantity });
    }
    for (const [id, { offer, qty, name }] of [...need].sort(([a], [b]) => a.localeCompare(b))) {
      const taken = offer
        ? await tx.update(s.surplusOffers).set({ quantityLeft: sql`${s.surplusOffers.quantityLeft} - ${qty}` }).where(and(eq(s.surplusOffers.id, id), eq(s.surplusOffers.isActive, true), gte(s.surplusOffers.quantityLeft, qty))).returning({ id: s.surplusOffers.id })
        : await tx.update(s.inventory).set({ quantity: sql`${s.inventory.quantity} - ${qty}` }).where(and(eq(s.inventory.menuItemId, id), gte(s.inventory.quantity, qty))).returning({ id: s.inventory.menuItemId });
      if (!taken.length) throw conflict("stock", `${name} just sold out. Update your cart to continue.`);
    }

    const [r] = await tx.select().from(s.restaurants).where(eq(s.restaurants.id, cart.restaurant!.id));
    const travel = travelMinutes(roadKm(r, address));
    const cod = input.paymentMethod === "cod";
    const [order] = await tx.insert(s.orders).values({
      userId, restaurantId: r.id, status: cod ? "placed" : "pending_payment", ...cart.totals, commissionBps: r.commissionBps, couponCode: cart.coupon?.code ?? null,
      address: { label: address.label, line1: address.line1, landmark: address.landmark, area: address.area, pincode: address.pincode, lat: address.lat, lng: address.lng },
      paymentMethod: input.paymentMethod, contactless: input.contactless, noCutlery: input.noCutlery, deliveryNote: input.deliveryNote || null, source: cart.source,
      prepMinutes: r.prepMinutes, travelMinutes: travel, etaAt: new Date(Date.now() + (r.prepMinutes + travel) * 6e4), idempotencyKey: input.idempotencyKey,
    }).returning();
    await tx.insert(s.orderItems).values(cart.lines.map((l) => ({
      orderId: order.id, menuItemId: l.menuItemId, surplusOfferId: l.surplusOfferId, name: l.name, category: l.category, image: l.image, diet: l.diet, unitPrice: l.unitPrice, quantity: l.quantity,
      options: l.options.map(({ name, group, priceDelta }) => ({ name, group, priceDelta })), instructions: l.instructions,
    })));
    await tx.insert(s.payments).values({ orderId: order.id, method: input.paymentMethod, amount: order.total, ...provider });
    await tx.insert(s.orderStatusHistory).values({ orderId: order.id, status: order.status, actorId: userId, actorRole: "customer" });
    if (couponId) {
      await tx.insert(s.couponRedemptions).values({ orderId: order.id, couponId, userId });
      await tx.update(s.coupons).set({ usedCount: sql`${s.coupons.usedCount} + 1` }).where(eq(s.coupons.id, couponId));
    }
    await tx.delete(s.cartItems).where(eq(s.cartItems.cartId, cart.id!));
    await tx.update(s.carts).set({ restaurantId: null, couponCode: null, source: "menu" }).where(eq(s.carts.id, cart.id!));
    if (cod) await announce(tx, order);
    return order;
  });
}

async function announce(tx: Tx, order: Order) {
  await notify(tx, await staffOf(tx, order.restaurantId), { title: `New order ${orderCode(order.number)}`, body: `${rupees(order.total)}, ${order.address.area}`, href: "/partner/orders" });
  await publish(tx, topicsFor(order), { type: "order", orderId: order.id });
}

/** Applies one status change with its side effects. The caller must already know the actor is who they claim to be. */
export async function transition(orderId: string, to: OrderStatus, actor: Actor, extra: { prepMinutes?: number; note?: string } = {}) {
  const db = await getDb();
  const result = await db.transaction((tx) => transitionTx(tx, orderId, to, actor, extra));
  if (result.refund) await refundPayment(result.order.id);
  return result.order;
}

export async function transitionTx(tx: Tx, orderId: string, to: OrderStatus, actor: Actor, extra: { prepMinutes?: number; note?: string } = {}) {
  const [order] = await tx.select().from(s.orders).where(eq(s.orders.id, orderId)).for("update");
  if (!order) throw notFound("That order");
  await authorize(tx, order, actor);
  if (!canTransition(order.status, to, actor.role)) throw conflict("bad_transition", `This order is “${STATUS_LABEL[order.status]}” and cannot move to “${STATUS_LABEL[to]}”.`);

  const now = new Date();
  const patch: Partial<Order> = { status: to };
  let refund = false;
  if (to === "confirmed") {
    patch.prepMinutes = extra.prepMinutes ?? order.prepMinutes;
    patch.etaAt = new Date(now.getTime() + (patch.prepMinutes + order.travelMinutes) * 6e4);
  }
  if (to === "out_for_delivery") {
    const [a] = await tx.update(s.deliveryAssignments).set({ status: "picked_up", pickedUpAt: now }).where(and(eq(s.deliveryAssignments.orderId, orderId), eq(s.deliveryAssignments.status, "accepted"))).returning();
    if (!a) throw conflict("no_partner", "A delivery partner must accept this order first.");
    patch.etaAt = new Date(now.getTime() + order.travelMinutes * 6e4);
  }
  if (to === "delivered") {
    patch.deliveredAt = now;
    await tx.update(s.deliveryAssignments).set({ status: "delivered", deliveredAt: now }).where(and(eq(s.deliveryAssignments.orderId, orderId), eq(s.deliveryAssignments.status, "picked_up")));
    if (order.paymentMethod === "cod") {
      patch.paymentStatus = "paid";
      await tx.update(s.payments).set({ status: "paid" }).where(eq(s.payments.orderId, orderId));
    }
    await tx.execute(sql`update menu_items m set sold_count = m.sold_count + x.n from (select menu_item_id id, sum(quantity)::int n from order_items where order_id = ${orderId} and menu_item_id is not null group by 1) x where x.id = m.id`);
  }
  if (to === "cancelled" || to === "rejected") {
    await restock(tx, orderId);
    await tx.update(s.deliveryAssignments).set({ status: "cancelled" }).where(and(eq(s.deliveryAssignments.orderId, orderId), inArray(s.deliveryAssignments.status, ["offered", "accepted"])));
    refund = order.paymentStatus === "paid";
  }
  const [updated] = await tx.update(s.orders).set(patch).where(eq(s.orders.id, orderId)).returning();
  await tx.insert(s.orderStatusHistory).values({ orderId, status: to, actorId: actor.id, actorRole: actor.via ?? actor.role, note: extra.note });

  if (to === "placed") await announce(tx, updated);
  if (to === "confirmed") await assignPartner(tx, updated);
  if (to === "ready") await assignWaiting(tx);
  const message = CUSTOMER_MESSAGE[to];
  if (message) await notify(tx, [order.userId], { title: `${orderCode(order.number)}: ${STATUS_LABEL[to]}`, body: message, href: `/track/${orderId}` });
  const riders = await tx.select({ id: s.deliveryAssignments.partnerId }).from(s.deliveryAssignments).where(eq(s.deliveryAssignments.orderId, orderId));
  await publish(tx, [...topicsFor(updated), ...riders.map((r) => `user:${r.id}` as const)], { type: "order", orderId });
  return { order: updated, refund };
}

const CUSTOMER_MESSAGE: Partial<Record<OrderStatus, string>> = {
  confirmed: "The kitchen has your order.", preparing: "Your food is being cooked.", ready: "Packed and waiting for the rider.",
  out_for_delivery: "Your rider is on the way.", delivered: "Enjoy your meal. Tell us how it was.",
  rejected: "The restaurant could not take this order. Any payment is refunded.", cancelled: "This order was cancelled. Any payment is refunded.",
};

async function authorize(tx: Tx, order: Order, actor: Actor) {
  if (actor.role === "admin" || actor.role === "system") return;
  if (actor.role === "customer") {
    if (order.userId !== actor.id) throw notFound("That order"); // do not confirm that someone else's order exists
    return;
  }
  if (actor.role === "restaurant") {
    if (!actor.id || !(await staffOf(tx, order.restaurantId)).includes(actor.id)) throw forbidden();
    return;
  }
  const [a] = await tx.select({ id: s.deliveryAssignments.id }).from(s.deliveryAssignments).where(and(eq(s.deliveryAssignments.orderId, order.id), eq(s.deliveryAssignments.partnerId, actor.id!), inArray(s.deliveryAssignments.status, ["offered", "accepted", "picked_up"])));
  if (!a) throw forbidden();
}

async function restock(tx: Tx, orderId: string) {
  const lines = await tx.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId)).orderBy(asc(s.orderItems.menuItemId));
  for (const l of lines) {
    if (l.surplusOfferId) await tx.update(s.surplusOffers).set({ quantityLeft: sql`least(${s.surplusOffers.quantityTotal}, ${s.surplusOffers.quantityLeft} + ${l.quantity})` }).where(eq(s.surplusOffers.id, l.surplusOfferId));
    else if (l.menuItemId) await tx.update(s.inventory).set({ quantity: sql`${s.inventory.quantity} + ${l.quantity}` }).where(eq(s.inventory.menuItemId, l.menuItemId));
  }
  const [used] = await tx.delete(s.couponRedemptions).where(eq(s.couponRedemptions.orderId, orderId)).returning();
  if (used) await tx.update(s.coupons).set({ usedCount: sql`greatest(0, ${s.coupons.usedCount} - 1)` }).where(eq(s.coupons.id, used.couponId));
}

const UNPAID_MINUTES = 15;
/** Releases stock held by abandoned payments. Runs on demand, so no scheduler is needed. */
export async function expireUnpaid() {
  const db = await getDb();
  const stale = await db.select({ id: s.orders.id }).from(s.orders).where(and(eq(s.orders.status, "pending_payment"), lt(s.orders.createdAt, new Date(Date.now() - UNPAID_MINUTES * 6e4)))).limit(20);
  for (const { id } of stale) {
    await transition(id, "cancelled", { id: null, role: "system" }, { note: "Payment was not completed in time" }).catch((e) => { if (!(e instanceof AppError)) throw e; });
  }
}

// ---------------------------------------------------------------- reads
type Viewer = { role: "customer" | "restaurant" | "delivery" | "admin"; id: string };

export async function getOrder(orderId: string, viewer: Viewer) {
  const db = await getDb();
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) throw notFound("That order");
  const [row] = await db.select({ o: s.orders, r: s.restaurants, customer: s.profiles }).from(s.orders).innerJoin(s.restaurants, eq(s.restaurants.id, s.orders.restaurantId)).innerJoin(s.profiles, eq(s.profiles.userId, s.orders.userId)).where(eq(s.orders.id, orderId));
  if (!row) throw notFound("That order");
  await db.transaction((tx) => authorize(tx, row.o, viewer));
  const [items, history, [payment], [review], [rider]] = await Promise.all([
    db.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId)).orderBy(asc(s.orderItems.id)),
    db.select({ status: s.orderStatusHistory.status, actorRole: s.orderStatusHistory.actorRole, note: s.orderStatusHistory.note, createdAt: s.orderStatusHistory.createdAt }).from(s.orderStatusHistory).where(eq(s.orderStatusHistory.orderId, orderId)).orderBy(asc(s.orderStatusHistory.createdAt)),
    db.select().from(s.payments).where(eq(s.payments.orderId, orderId)).orderBy(desc(s.payments.createdAt)).limit(1),
    db.select().from(s.reviews).where(eq(s.reviews.orderId, orderId)),
    db.select({ status: s.deliveryAssignments.status, pickedUpAt: s.deliveryAssignments.pickedUpAt, name: s.profiles.fullName, phone: s.profiles.phone, vehicle: s.deliveryPartners.vehicle, plate: s.deliveryPartners.plate, lat: s.deliveryPartners.lat, lng: s.deliveryPartners.lng, locatedAt: s.deliveryPartners.locatedAt })
      .from(s.deliveryAssignments).innerJoin(s.profiles, eq(s.profiles.userId, s.deliveryAssignments.partnerId)).innerJoin(s.deliveryPartners, eq(s.deliveryPartners.userId, s.deliveryAssignments.partnerId))
      .where(and(eq(s.deliveryAssignments.orderId, orderId), inArray(s.deliveryAssignments.status, ["accepted", "picked_up", "delivered"]))),
  ]);
  return {
    ...row.o, items, history, review: review ?? null, rider: rider ?? null,
    payment: payment ? { provider: payment.provider, status: payment.status, providerOrderId: payment.providerOrderId, failureReason: payment.failureReason } : null,
    restaurant: { id: row.r.id, slug: row.r.slug, name: row.r.name, image: row.r.coverImage, addressLine: row.r.addressLine, area: row.r.area, lat: row.r.lat, lng: row.r.lng },
    customer: { name: row.customer.fullName, phone: row.customer.phone },
  };
}
export type OrderDetail = Awaited<ReturnType<typeof getOrder>>;

export async function listOrders(f: { userId?: string; restaurantId?: string; statuses?: OrderStatus[]; q?: string; page?: number; size?: number }) {
  const db = await getDb();
  const where: (SQL | undefined)[] = [f.userId ? eq(s.orders.userId, f.userId) : undefined, f.restaurantId ? eq(s.orders.restaurantId, f.restaurantId) : undefined, f.statuses?.length ? inArray(s.orders.status, f.statuses) : undefined];
  if (f.q) {
    const n = Number(f.q.replace(/^ff-?/i, "")) - 1000;
    where.push(or(ilike(s.profiles.fullName, `%${f.q}%`), ilike(s.restaurants.name, `%${f.q}%`), Number.isInteger(n) ? eq(s.orders.number, n) : undefined));
  }
  const size = f.size ?? 12, page = Math.max(1, f.page ?? 1);
  const from = <T extends { from: (t: typeof s.orders) => any }>(q: T) => q.from(s.orders).innerJoin(s.restaurants, eq(s.restaurants.id, s.orders.restaurantId)).innerJoin(s.profiles, eq(s.profiles.userId, s.orders.userId)).where(and(...where));
  const cols = { id: s.orders.id, number: s.orders.number, status: s.orders.status, total: s.orders.total, createdAt: s.orders.createdAt, etaAt: s.orders.etaAt, paymentMethod: s.orders.paymentMethod, paymentStatus: s.orders.paymentStatus, noCutlery: s.orders.noCutlery, prepMinutes: s.orders.prepMinutes, isSimulated: s.orders.isSimulated, area: sql<string>`${s.orders.address} ->> 'area'`, restaurant: s.restaurants.name, restaurantSlug: s.restaurants.slug, image: s.restaurants.coverImage, customer: s.profiles.fullName };
  const rows = (await from(db.select(cols)).orderBy(desc(s.orders.createdAt)).limit(size).offset((page - 1) * size)) as { [K in keyof typeof cols]: any }[];
  const [{ n: total }] = await from(db.select({ n: sql<number>`count(*)::int` }));
  const ids = rows.map((r) => r.id as string);
  const items = ids.length ? await db.select().from(s.orderItems).where(inArray(s.orderItems.orderId, ids)).orderBy(asc(s.orderItems.id)) : [];
  return {
    total: total as number, page, pages: Math.max(1, Math.ceil(total / size)),
    orders: rows.map((r) => ({
      ...(r as { id: string; number: number; status: OrderStatus; total: number; createdAt: Date; etaAt: Date | null; paymentMethod: "cod" | "upi" | "card"; paymentStatus: "pending" | "paid" | "failed" | "refunded"; noCutlery: boolean; prepMinutes: number; isSimulated: boolean; area: string; restaurant: string; restaurantSlug: string; image: string; customer: string }),
      items: items.filter((i) => i.orderId === r.id).map((i) => ({ id: i.id, menuItemId: i.menuItemId, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, options: i.options, instructions: i.instructions, diet: i.diet, surplus: Boolean(i.surplusOfferId) })),
    })),
  };
}
export type OrderRow = Awaited<ReturnType<typeof listOrders>>["orders"][number];

export async function addReview(userId: string, orderId: string, rating: number, comment: string | null) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(s.orders).where(and(eq(s.orders.id, orderId), eq(s.orders.userId, userId)));
    if (!o) throw notFound("That order");
    if (o.status !== "delivered") throw conflict("not_delivered", "You can review an order once it is delivered.");
    const [row] = await tx.insert(s.reviews).values({ orderId, userId, restaurantId: o.restaurantId, rating, comment }).onConflictDoNothing().returning();
    if (!row) throw conflict("reviewed", "You have already reviewed this order.");
    await tx.update(s.restaurants).set({ ratingAvg: sql`(select round(avg(rating), 2) from reviews where restaurant_id = ${o.restaurantId})`, ratingCount: sql`(select count(*) from reviews where restaurant_id = ${o.restaurantId})` }).where(eq(s.restaurants.id, o.restaurantId));
  });
}

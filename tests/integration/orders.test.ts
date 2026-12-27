import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { getCart, setCoupon, setQuantity } from "@/server/services/cart";
import { publicCoupons } from "@/server/services/catalog";
import { respondToOffer } from "@/server/services/delivery";
import { addReview, getOrder, transition } from "@/server/services/orders";
import { saveItem } from "@/server/services/partner";
import { assignmentFor, code, dish, fill, getDb, newCustomer, order, owner, rider, s, setStock } from "./helpers";

let paneer: Awaited<ReturnType<typeof dish>>;
beforeAll(async () => { paneer = await dish("Paneer Butter Masala"); await setStock(paneer.id, 100); });

describe("coupons on show", () => {
  it("stops offering the first-order code once someone has ordered", async () => {
    const c = await newCustomer();
    const codes = async () => (await publicCoupons(c.id)).map((x) => x.code);
    expect(await codes()).toContain("WELCOME100");
    await fill(c.id, paneer.id);
    await order(c);
    expect(await codes()).not.toContain("WELCOME100");
    expect((await publicCoupons()).map((x) => x.code)).toContain("WELCOME100");
  });
});

describe("placing an order", () => {
  it("recalculates on the server, snapshots prices, takes stock and empties the cart", async () => {
    const c = await newCustomer();
    await fill(c.id, paneer.id, 2);
    const cart = await getCart({ userId: c.id }, c.address);
    const before = (await dish(paneer.name)).stock;
    const o = await order(c);
    expect(o).toMatchObject({ status: "placed", ...cart.totals });
    expect((await dish(paneer.name)).stock).toBe(before - 2);
    expect((await getCart({ userId: c.id }, c.address)).count).toBe(0);
    // A later price change must not touch the order.
    await (await getDb()).update(s.menuItems).set({ price: paneer.price + 5000 }).where(eq(s.menuItems.id, paneer.id));
    const saved = await getOrder(o.id, { role: "customer", id: c.id });
    await (await getDb()).update(s.menuItems).set({ price: paneer.price }).where(eq(s.menuItems.id, paneer.id));
    expect(saved.items[0].unitPrice * 2).toBe(o.subtotal);
  });
  it("refuses a total that no longer matches", async () => {
    const c = await newCustomer();
    await fill(c.id, paneer.id);
    expect(await code(order(c, { expectedTotal: 100 }))).toBe("price_changed");
  });
  it("creates one order for a double click", async () => {
    const c = await newCustomer();
    await fill(c.id, paneer.id);
    const { totals } = await getCart({ userId: c.id }, c.address);
    const same = { idempotencyKey: "double-click-1", expectedTotal: totals.total };
    const [a, b] = await Promise.all([order(c, same), order(c, same)]);
    expect(a.id).toBe(b.id);
  });
  it("refuses an empty cart, someone else's address and an order under the minimum", async () => {
    const c = await newCustomer(), other = await newCustomer();
    expect(await code(order(c, { expectedTotal: 0 }))).not.toBe("ok");
    await fill(c.id, paneer.id);
    expect(await code(order(c, { addressId: other.address.id }))).toBe("not_found");
    const naan = await dish("Butter Naan");
    const d = await newCustomer();
    await fill(d.id, naan.id);
    expect(await code(order(d))).toBe("blocked");
  });
  it("keeps an order to one restaurant unless the customer agrees to start over", async () => {
    const c = await newCustomer();
    await fill(c.id, paneer.id);
    const bowl = await dish("Rainbow Chickpea Bowl");
    expect(await code(fill(c.id, bowl.id))).toBe("different_restaurant");
    const { addToCart } = await import("@/server/services/cart");
    await addToCart({ userId: c.id }, { lines: [{ menuItemId: bowl.id, quantity: 1, optionIds: [] }], replace: true, source: "menu" } as never);
    expect((await getCart({ userId: c.id }, c.address)).lines.map((l) => l.name)).toEqual([bowl.name]);
  });
});

describe("stock", () => {
  it("never sells the last portion twice", async () => {
    const item = await dish("Malai Kofta");
    await setStock(item.id, 1);
    const people = await Promise.all([newCustomer(), newCustomer(), newCustomer()]);
    // Each also takes one curry, so nobody is stopped by the minimum order.
    for (const p of people) { await fill(p.id, item.id); await fill(p.id, paneer.id); }
    const results = await Promise.all(people.map((p) => code(order(p))));
    expect(results.filter((r) => r === "ok")).toHaveLength(1);
    expect((await dish(item.name)).stock).toBe(0);
  });
  it("limits cart quantity to what is left", async () => {
    const c = await newCustomer();
    const item = await dish("Butter Naan");
    await setStock(item.id, 3);
    expect(await code(fill(c.id, item.id, 4))).toBe("stock");
    await fill(c.id, item.id, 3);
    const [line] = (await getCart({ userId: c.id }, c.address)).lines;
    expect(await code(setQuantity({ userId: c.id }, line.id, 4))).toBe("stock");
  });
  it("comes back when an order is cancelled or declined", async () => {
    const start = (await dish(paneer.name)).stock;
    const c = await newCustomer();
    await fill(c.id, paneer.id, 2);
    const a = await order(c);
    await transition(a.id, "cancelled", { id: c.id, role: "customer" });
    await fill(c.id, paneer.id, 3);
    const b = await order(c);
    await transition(b.id, "rejected", await owner());
    expect((await dish(paneer.name)).stock).toBe(start);
  });
});

describe("coupons at checkout", () => {
  it("applies a first-order coupon once, and gives it back on cancellation", async () => {
    const db = await getDb();
    const [rule] = await db.select().from(s.coupons).where(eq(s.coupons.firstOrderOnly, true));
    const c = await newCustomer();
    await fill(c.id, paneer.id, 2);
    await setCoupon({ userId: c.id }, rule.code, c.address);
    const o = await order(c);
    expect(o.discount).toBeGreaterThan(0);
    await fill(c.id, paneer.id, 2);
    expect(await code(setCoupon({ userId: c.id }, rule.code, c.address))).toBe("coupon");
    await transition(o.id, "cancelled", { id: c.id, role: "customer" });
    expect(await code(setCoupon({ userId: c.id }, rule.code, c.address))).toBe("ok");
    expect((await db.select().from(s.coupons).where(eq(s.coupons.id, rule.id)))[0].usedCount).toBe(rule.usedCount);
  });
});

describe("from kitchen to doorstep", () => {
  it("runs the whole journey, with each person limited to their own part", async () => {
    const c = await newCustomer(), kitchen = await owner(), courier = await rider();
    await fill(c.id, paneer.id);
    const o = await order(c);
    const customer = { id: c.id, role: "customer" as const };
    expect(await code(transition(o.id, "confirmed", customer))).toBe("bad_transition");
    expect(await code(transition(o.id, "confirmed", await owner("greenhouse-kitchen")))).toBe("forbidden");
    expect(await code(transition(o.id, "ready", kitchen))).toBe("bad_transition");

    await transition(o.id, "confirmed", kitchen, { prepMinutes: 25 });
    expect(await code(transition(o.id, "cancelled", customer))).toBe("bad_transition");
    const offer = await assignmentFor(o.id, courier.id);
    expect(offer.status).toBe("offered");
    expect(await code(respondToOffer(c.id, offer.id, true))).toBe("forbidden");
    await transition(o.id, "preparing", kitchen);
    await transition(o.id, "ready", kitchen);
    expect(await code(transition(o.id, "out_for_delivery", courier))).toBe("no_partner"); // not accepted yet
    await respondToOffer(courier.id, offer.id, true);
    await transition(o.id, "out_for_delivery", courier);
    expect(await code(addReview(c.id, o.id, 5, null))).toBe("not_delivered");
    await transition(o.id, "delivered", courier);

    const done = await getOrder(o.id, { role: "customer", id: c.id });
    expect(done).toMatchObject({ status: "delivered", paymentStatus: "paid", prepMinutes: 25 });
    expect(done.history.map((h) => h.status)).toEqual(["placed", "confirmed", "preparing", "ready", "out_for_delivery", "delivered"]);
    await addReview(c.id, o.id, 5, "Hot and on time");
    expect(await code(addReview(c.id, o.id, 1, null))).toBe("reviewed");
    expect(await code(transition(o.id, "cancelled", { id: null, role: "admin" }))).toBe("bad_transition");
  });
  it("passes a declined delivery to another rider", async () => {
    const c = await newCustomer(), courier = await rider();
    await fill(c.id, paneer.id);
    const o = await order(c);
    await transition(o.id, "confirmed", await owner());
    await respondToOffer(courier.id, (await assignmentFor(o.id, courier.id)).id, false);
    const all = await (await getDb()).select().from(s.deliveryAssignments).where(eq(s.deliveryAssignments.orderId, o.id));
    expect(all.map((a) => a.status).sort()).toEqual(["declined", "offered"]);
    expect(await code(transition(o.id, "out_for_delivery", courier))).toBe("forbidden");
  });
});

it("a partner cannot edit another restaurant's dish", async () => {
  const other = await (await getDb()).select().from(s.restaurants).where(eq(s.restaurants.slug, "greenhouse-kitchen"));
  expect(await code(saveItem(other[0].id, { ...paneer, groups: [], stock: 1 } as never, paneer.id))).toBe("not_found");
  expect((await dish(paneer.name)).restaurantId).toBe(paneer.restaurantId);
});

it("demo data leaves every rider free to take new orders", async () => {
  const { sql } = await import("drizzle-orm");
  const busy = await (await getDb()).execute(sql`select a.id from delivery_assignments a join orders o on o.id = a.order_id where a.status in ('offered','accepted','picked_up') and o.status in ('cancelled','rejected','delivered')`);
  expect(busy.rows).toEqual([]);
});

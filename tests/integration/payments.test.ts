import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleWebhook, settle, simulate, verifyRazorpayCheckout } from "@/server/payments";
import { sign } from "@/server/payments/signature";
import { expireUnpaid, getOrder, transition } from "@/server/services/orders";
import { code, dish, fill, getDb, newCustomer, order, s, setStock } from "./helpers";

async function unpaid() {
  const item = await dish("Paneer Butter Masala");
  await setStock(item.id, 50);
  const c = await newCustomer();
  await fill(c.id, item.id);
  const o = await order(c, { paymentMethod: "upi" });
  const view = () => getOrder(o.id, { role: "customer", id: c.id });
  return { c, o, view, item, provider: (await view()).payment!.providerOrderId! };
}
afterEach(() => vi.unstubAllEnvs());

describe("simulated gateway", () => {
  it("holds the order until payment succeeds", async () => {
    const { c, o, view } = await unpaid();
    expect(o.status).toBe("pending_payment");
    await simulate(c.id, o.id, "failure");
    expect(await view()).toMatchObject({ status: "pending_payment", paymentStatus: "failed", payment: { failureReason: expect.stringMatching(/Simulated/) } });
    await simulate(c.id, o.id, "success");
    expect(await view()).toMatchObject({ status: "placed", paymentStatus: "paid" });
  });
  it("refunds when a paid order is cancelled", async () => {
    const { c, o, view } = await unpaid();
    await simulate(c.id, o.id, "success");
    await transition(o.id, "cancelled", { id: c.id, role: "customer" });
    expect(await view()).toMatchObject({ status: "cancelled", paymentStatus: "refunded" });
  });
  it("cannot be used by another customer, or outside demo mode", async () => {
    const { c, o } = await unpaid();
    expect(await code(simulate((await newCustomer()).id, o.id, "success"))).toBe("not_found");
    vi.stubEnv("DEMO_MODE", "false");
    expect(await code(simulate(c.id, o.id, "success"))).toBe("not_found");
  });
  it("releases stock when nobody pays, and refunds a payment that arrives late", async () => {
    const { o, view, item, provider } = await unpaid();
    const held = (await dish(item.name)).stock;
    await (await getDb()).update(s.orders).set({ createdAt: new Date(Date.now() - 16 * 60_000) }).where(eq(s.orders.id, o.id));
    await expireUnpaid();
    expect((await view()).status).toBe("cancelled");
    expect((await dish(item.name)).stock).toBe(held + 1);
    await settle(provider, "pay_late", o.total);
    expect(await view()).toMatchObject({ status: "cancelled", paymentStatus: "refunded" });
  });
});

describe("Razorpay webhook", () => {
  const secret = "whsec_test";
  const event = (orderId: string, amount: number) => JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: orderId, amount } } } });
  it("rejects a missing or forged signature", async () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", secret);
    const { o, view, provider } = await unpaid();
    const body = event(provider, o.total);
    expect(await code(handleWebhook(body, "", "e1", "razorpay"))).toBe("bad_signature");
    expect(await code(handleWebhook(body, sign(body, "guess"), "e1", "razorpay"))).toBe("bad_signature");
    expect((await view()).status).toBe("pending_payment");
  });
  it("rejects everything when no secret is configured", async () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");
    const body = event("x", 1);
    expect(await code(handleWebhook(body, sign(body, ""), "e0", "razorpay"))).toBe("bad_signature");
  });
  it("applies a signed event once, however often it is delivered", async () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", secret);
    const { o, view, provider } = await unpaid();
    const body = event(provider, o.total);
    for (let i = 0; i < 3; i++) await handleWebhook(body, sign(body, secret), "evt_same", "razorpay");
    const v = await view();
    expect(v).toMatchObject({ status: "placed", paymentStatus: "paid" });
    expect(v.history.filter((h) => h.status === "placed")).toHaveLength(1);
  });
  it("does not accept a different amount", async () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", secret);
    const { view, provider } = await unpaid();
    const body = event(provider, 100);
    expect(await code(handleWebhook(body, sign(body, secret), "evt_short", "razorpay"))).toBe("amount_mismatch");
    expect((await view()).paymentStatus).not.toBe("paid");
  });
  it("verifies the browser callback against the order", async () => {
    vi.stubEnv("RAZORPAY_KEY_SECRET", "key_secret");
    const { c, o, view, provider } = await unpaid();
    await (await getDb()).update(s.payments).set({ provider: "razorpay" }).where(eq(s.payments.orderId, o.id));
    expect(await code(verifyRazorpayCheckout(c.id, o.id, "pay_9", sign("other|pay_9", "key_secret")))).toBe("bad_signature");
    await verifyRazorpayCheckout(c.id, o.id, "pay_9", sign(`${provider}|pay_9`, "key_secret"));
    expect((await view()).status).toBe("placed");
  });
});

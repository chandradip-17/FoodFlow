import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db";
import * as s from "../db/schema";
import { env, isDemo, razorpayEnabled } from "../env";
import { AppError, conflict, notFound } from "../errors";
import { sign, verifySignature } from "./signature";

/**
 * Two online providers share one path: signed event in, verified, applied exactly once.
 *  - razorpay:  real gateway (use test keys). Cards are entered in Razorpay's own window.
 *  - simulator: demo mode only. Plays the gateway's part and signs its events the same way.
 */
export type PaymentOptions = { cod: true; online: "razorpay" | "simulator" | null };
export const paymentOptions = (): PaymentOptions => ({ cod: true, online: razorpayEnabled() ? "razorpay" : isDemo() ? "simulator" : null });

const g = globalThis as typeof globalThis & { __simSecret?: string };
const simulatorSecret = () => (g.__simSecret ??= randomBytes(32).toString("hex"));

async function razorpay(path: string, init: { method: string; body?: unknown }) {
  const e = env();
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init.method, signal: AbortSignal.timeout(10_000), body: init.body ? JSON.stringify(init.body) : undefined,
    headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${e.RAZORPAY_KEY_ID}:${e.RAZORPAY_KEY_SECRET}`).toString("base64")}` },
  }).catch(() => null);
  if (!res?.ok) {
    console.error("Razorpay request failed", path, res?.status);
    throw new AppError(502, "gateway", "The payment provider is not responding. Try again or choose cash on delivery.");
  }
  return res.json();
}

/** Creates the provider-side order. Returns the columns for our payments row. */
export async function openPayment(method: "cod" | "upi" | "card", amount: number) {
  if (method === "cod") return { provider: "cod" as const, providerOrderId: null };
  const { online } = paymentOptions();
  if (online === "simulator") return { provider: online, providerOrderId: `sim_order_${randomBytes(9).toString("hex")}` };
  if (online === "razorpay") {
    const order = await razorpay("/orders", { method: "POST", body: { amount, currency: "INR" } });
    return { provider: online, providerOrderId: z.string().parse(order.id) };
  }
  throw new AppError(400, "no_gateway", "Online payment is not set up. Choose cash on delivery.");
}

const eventSchema = z.object({
  event: z.string(),
  payload: z.object({ payment: z.object({ entity: z.object({ id: z.string(), order_id: z.string().nullish(), amount: z.number().int(), error_description: z.string().nullish() }) }).optional() }),
});

export async function handleWebhook(rawBody: string, signature: string, eventId: string | null, provider: "razorpay" | "simulator") {
  const secret = provider === "simulator" ? simulatorSecret() : env().RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !verifySignature(rawBody, signature, secret)) throw new AppError(401, "bad_signature", "Invalid webhook signature.");
  const { event, payload } = eventSchema.parse(JSON.parse(rawBody));
  const p = payload.payment?.entity;
  if (!p?.order_id) return;
  const db = await getDb();
  if (eventId) {
    const seen = await db.insert(s.paymentEvents).values({ eventId, type: event }).onConflictDoNothing().returning();
    if (!seen.length) return;
  }
  try {
    if (event === "payment.captured") await settle(p.order_id, p.id, p.amount);
    if (event === "payment.failed") await markFailed(p.order_id, p.error_description ?? "The bank declined the payment.");
  } catch (e) {
    if (eventId) await db.delete(s.paymentEvents).where(eq(s.paymentEvents.eventId, eventId)); // let the provider retry
    throw e;
  }
}

/** Razorpay's browser callback. The signature proves the payment belongs to this order. */
export async function verifyRazorpayCheckout(userId: string, orderId: string, paymentId: string, signature: string) {
  const payment = await ownPayment(userId, orderId);
  const secret = env().RAZORPAY_KEY_SECRET;
  if (payment.provider !== "razorpay" || !secret || !payment.providerOrderId) throw notFound("That payment");
  if (!verifySignature(`${payment.providerOrderId}|${paymentId}`, signature, secret)) throw new AppError(400, "bad_signature", "The payment could not be verified.");
  await settle(payment.providerOrderId, paymentId, payment.amount);
}

export async function simulate(userId: string, orderId: string, outcome: "success" | "failure") {
  if (!isDemo()) throw notFound("That page");
  const payment = await ownPayment(userId, orderId);
  if (payment.provider !== "simulator") throw notFound("That payment");
  const body = JSON.stringify({
    event: outcome === "success" ? "payment.captured" : "payment.failed",
    payload: { payment: { entity: { id: `sim_pay_${randomBytes(9).toString("hex")}`, order_id: payment.providerOrderId, amount: payment.amount, error_description: outcome === "failure" ? "Simulated decline: insufficient funds." : null } } },
  });
  await handleWebhook(body, sign(body, simulatorSecret()), `sim_evt_${randomBytes(9).toString("hex")}`, "simulator");
}

async function ownPayment(userId: string, orderId: string) {
  const db = await getDb();
  const [row] = await db.select({ p: s.payments }).from(s.payments).innerJoin(s.orders, eq(s.orders.id, s.payments.orderId)).where(and(eq(s.orders.id, orderId), eq(s.orders.userId, userId)));
  if (!row) throw notFound("That payment");
  return row.p;
}

/** Idempotent: the browser callback and the webhook may both arrive, in either order. */
export async function settle(providerOrderId: string, providerPaymentId: string, amount: number) {
  const { transitionTx } = await import("../services/orders");
  const db = await getDb();
  const lateOrderId = await db.transaction(async (tx) => {
    const [p] = await tx.select().from(s.payments).where(eq(s.payments.providerOrderId, providerOrderId)).for("update");
    if (!p) throw notFound("That payment");
    if (p.status === "paid" || p.status === "refunded") return null;
    if (p.amount !== amount) throw conflict("amount_mismatch", "The amount paid does not match the order.");
    await tx.update(s.payments).set({ status: "paid", providerPaymentId, failureReason: null }).where(eq(s.payments.id, p.id));
    const [order] = await tx.update(s.orders).set({ paymentStatus: "paid" }).where(eq(s.orders.id, p.orderId)).returning();
    if (order.status !== "pending_payment") return order.id; // expired while the customer was paying
    await transitionTx(tx, p.orderId, "placed", { id: null, role: "system" }, { note: "Payment received" });
    return null;
  });
  if (lateOrderId) await refundPayment(lateOrderId);
}

async function markFailed(providerOrderId: string, reason: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(s.payments).where(eq(s.payments.providerOrderId, providerOrderId)).for("update");
    if (!p || p.status !== "pending" && p.status !== "failed") return;
    await tx.update(s.payments).set({ status: "failed", failureReason: reason }).where(eq(s.payments.id, p.id));
    await tx.update(s.orders).set({ paymentStatus: "failed" }).where(eq(s.orders.id, p.orderId));
  });
}

export async function refundPayment(orderId: string) {
  const db = await getDb();
  const [p] = await db.select().from(s.payments).where(and(eq(s.payments.orderId, orderId), eq(s.payments.status, "paid")));
  if (!p) return;
  if (p.provider === "razorpay") {
    try { await razorpay(`/payments/${p.providerPaymentId}/refund`, { method: "POST", body: { amount: p.amount } }); }
    catch { console.error(`Refund for order ${orderId} failed and needs a manual refund.`); return; } // stays "paid" so admins can see it is outstanding
  }
  await db.update(s.payments).set({ status: "refunded" }).where(eq(s.payments.id, p.id));
  await db.update(s.orders).set({ paymentStatus: "refunded" }).where(eq(s.orders.id, orderId));
}

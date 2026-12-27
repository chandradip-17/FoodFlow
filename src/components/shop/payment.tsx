"use client";
import { useEffect, useState } from "react";
import { FlaskConical, ShieldCheck } from "lucide-react";
import type { OrderDetail } from "@/server/services/orders";
import { api, messageOf } from "@/lib/api";
import { orderCode, rupees } from "@/lib/format";
import { Badge, Skeleton } from "../ui/bits";
import { Button } from "../ui/button";
import { Dialog, DialogContent } from "../ui/overlay";

type RazorpayWindow = { Razorpay?: new (o: object) => { open: () => void; on: (e: string, f: (r: { error?: { description?: string } }) => void) => void } };
const loadRazorpay = () => new Promise<void>((resolve, reject) => {
  if ((window as RazorpayWindow).Razorpay) return resolve();
  const s = document.createElement("script");
  s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => resolve(); s.onerror = () => reject(new Error("load"));
  document.body.append(s);
});

/** Card and UPI details are only ever typed into the provider's window. This app never receives them. */
export function PayPanel({ orderId, razorpayKey, onPaid }: { orderId: string; razorpayKey: string | null; onPaid: () => void }) {
  const [order, setOrder] = useState<Pick<OrderDetail, "number" | "total" | "status" | "paymentMethod" | "payment"> | null>(null);
  const [busy, setBusy] = useState<"success" | "failure" | "razorpay" | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<OrderDetail>(`/orders/${orderId}`).then((o) => { setOrder(o); if (o.payment?.status === "failed") setError(o.payment.failureReason); }).catch((e) => setError(messageOf(e))); }, [orderId]);

  const simulate = async (outcome: "success" | "failure") => {
    setBusy(outcome); setError(null);
    try {
      await new Promise((r) => setTimeout(r, 900)); // long enough to see the processing state
      await api("/payments/simulate", "POST", { orderId, outcome });
      if (outcome === "success") return onPaid();
      const o = await api<OrderDetail>(`/orders/${orderId}`);
      setError(o.payment?.failureReason ?? "The payment failed.");
    } catch (e) { setError(messageOf(e)); }
    setBusy(null);
  };
  const razorpay = async () => {
    setBusy("razorpay"); setError(null);
    try {
      await loadRazorpay();
      const w = new (window as RazorpayWindow).Razorpay!({
        key: razorpayKey, order_id: order!.payment!.providerOrderId, amount: order!.total, currency: "INR", name: "FoodFlow", description: orderCode(order!.number),
        handler: async (r: { razorpay_payment_id: string; razorpay_signature: string }) => { try { await api("/payments/verify", "POST", { orderId, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }); onPaid(); } catch (e) { setError(messageOf(e)); setBusy(null); } },
        modal: { ondismiss: () => setBusy(null) },
      });
      w.on("payment.failed", (r) => setError(r.error?.description ?? "The payment failed."));
      w.open();
    } catch { setError("The payment window could not be opened. Check your connection and try again."); setBusy(null); }
  };
  if (!order) return error ? <p role="alert" className="text-red">{error}</p> : <Skeleton className="h-40" />;
  const sim = order.payment?.provider === "simulator";
  return (
    <div className="grid gap-4">
      {sim && <div><Badge tone="amber"><FlaskConical aria-hidden />Simulated payment</Badge><p className="mt-2 text-sm text-muted">No money moves. This stands in for the {order.paymentMethod === "upi" ? "UPI app" : "card"} step and sends the same signed confirmation a real gateway would. Choose how it should end.</p></div>}
      <p className="tnum text-3xl font-semibold">{rupees(order.total)}</p>
      {error && <p role="alert" className="rounded-2xl bg-red-soft px-4 py-3 text-red"><strong className="font-semibold">Payment failed.</strong> {error} You have not been charged.</p>}
      {sim ? (
        <div className="grid gap-2">
          <Button size="lg" loading={busy === "success"} disabled={Boolean(busy)} onClick={() => simulate("success")}>{busy === "success" ? "Confirming payment" : error ? "Try again, approve it" : "Approve payment"}</Button>
          <Button variant="outline" loading={busy === "failure"} disabled={Boolean(busy)} onClick={() => simulate("failure")}>Decline payment</Button>
        </div>
      ) : <Button size="lg" loading={busy === "razorpay"} onClick={razorpay}>Pay with Razorpay</Button>}
      <p className="flex items-center gap-2 text-sm text-muted"><ShieldCheck className="size-4 shrink-0" aria-hidden />FoodFlow never sees or stores card details.</p>
    </div>
  );
}
export function PayDialog({ orderId, razorpayKey, onPaid, onClose }: { orderId: string | null; razorpayKey: string | null; onPaid: () => void; onClose: () => void }) {
  return <Dialog open={Boolean(orderId)} onOpenChange={(o) => !o && onClose()}>{orderId && <DialogContent title="Pay for your order"><div className="overflow-y-auto p-5 sm:p-6"><PayPanel orderId={orderId} razorpayKey={razorpayKey} onPaid={onPaid} /></div></DialogContent>}</Dialog>;
}

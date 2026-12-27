import type { Metadata } from "next";
import Link from "next/link";
import { TotalsList } from "@/components/shop/cart-parts";
import { CancelButton, PayNow, ReorderButton, ReviewForm } from "@/components/shop/order-actions";
import { Card, DietMark, Rating, StatusBadge } from "@/components/ui/bits";
import { buttonStyles } from "@/components/ui/button";
import { dayTime, orderCode, rupees, time } from "@/lib/format";
import { ACTIVE, STATUS_LABEL } from "@/lib/order-status";
import { pageUser } from "@/server/auth/session";
import { env, razorpayEnabled } from "@/server/env";
import { orNotFound } from "@/server/page-guard";
import { getOrder } from "@/server/services/orders";

export const metadata: Metadata = { title: "Order details" };
const METHOD = { cod: "Cash on delivery", upi: "UPI", card: "Card" };
const PAID = { pending: "not paid yet", paid: "paid", failed: "payment failed", refunded: "refunded" };
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await pageUser("customer", `/orders/${id}`);
  const o = await orNotFound(getOrder(id, { role: "customer", id: user.id }));
  const live = ACTIVE.includes(o.status);
  return (
    <div className="wrap pt-8">
      <div className="flex flex-wrap items-center gap-3"><h1 className="display text-4xl md:text-5xl">{orderCode(o.number)}</h1><StatusBadge status={o.status} /></div>
      <p className="mt-2 text-muted">{dayTime(o.createdAt)} from <Link href={`/restaurants/${o.restaurant.slug}`} className="font-semibold text-ink underline underline-offset-4">{o.restaurant.name}</Link></p>
      <div className="mt-5 flex flex-wrap gap-2">
        {live && <Link href={`/track/${o.id}`} className={buttonStyles()}>Track order</Link>}
        {!live && o.status !== "pending_payment" && <ReorderButton orderId={o.id} size="md" />}
        {(o.status === "placed" || o.status === "pending_payment") && <CancelButton orderId={o.id} />}
      </div>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid gap-8">
          {o.status === "pending_payment" && <Card className="p-6"><h2 className="display mb-3 text-2xl">Finish paying</h2><p className="mb-4 text-muted">We hold your items for 15 minutes. The kitchen starts once payment goes through.</p><PayNow orderId={o.id} razorpayKey={razorpayEnabled() ? env().RAZORPAY_KEY_ID! : null} /></Card>}
          <section><h2 className="display text-2xl">What you ordered</h2>
            <ul className="mt-3 divide-y divide-line">{o.items.map((i) => <li key={i.id} className="flex items-start gap-3 py-3.5"><DietMark diet={i.diet} className="mt-1" /><div className="min-w-0 flex-1"><p className="font-medium"><span className="tnum">{i.quantity} × </span>{i.name}</p>{i.options.length > 0 && <p className="text-sm text-muted">{i.options.map((x) => x.name).join(", ")}</p>}{i.surplusOfferId && <p className="text-sm text-green-ink">Surplus portion</p>}{i.instructions && <p className="text-sm text-muted">“{i.instructions}”</p>}</div><span className="tnum font-medium">{rupees(i.unitPrice * i.quantity)}</span></li>)}</ul>
          </section>
          {o.status === "delivered" && (o.review ? <section><h2 className="display text-2xl">Your review</h2><Rating value={o.review.rating} className="mt-3" />{o.review.comment && <p className="mt-1">{o.review.comment}</p>}</section> : <Card className="p-6"><ReviewForm orderId={o.id} restaurant={o.restaurant.name} /></Card>)}
          <section><h2 className="display text-2xl">History</h2><ol className="mt-3 grid gap-2">{o.history.map((h, n) => <li key={n} className="flex justify-between gap-4 border-b border-line pb-2"><span>{STATUS_LABEL[h.status]}{h.note && <span className="block text-sm text-muted">{h.note}</span>}</span><time className="tnum shrink-0 text-muted">{time(h.createdAt)}</time></li>)}</ol></section>
        </div>
        <Card className="grid gap-5 p-5">
          <TotalsList totals={{ subtotal: o.subtotal, discount: o.discount, deliveryFee: o.deliveryFee, tax: o.tax, total: o.total }} couponCode={o.couponCode} />
          <div className="border-t border-line pt-4"><h3 className="font-semibold">Payment</h3><p className="text-muted">{METHOD[o.paymentMethod]}, {PAID[o.paymentStatus]}{o.payment?.provider === "simulator" && " (simulated)"}</p></div>
          <div><h3 className="font-semibold">Delivered to</h3><p className="text-muted">{o.address.label}: {o.address.line1}, {o.address.area} {o.address.pincode}</p></div>
        </Card>
      </div>
    </div>
  );
}

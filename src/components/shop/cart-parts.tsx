"use client";
import Image from "@/components/photo";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { BadgePercent, Bike, Leaf, X } from "lucide-react";
import type { Totals } from "@/lib/pricing";
import { rupees } from "@/lib/format";
import { DietMark } from "../ui/bits";
import { Button } from "../ui/button";
import { Input } from "../ui/form";
import { Stepper } from "../ui/stepper";
import { useShop } from "./provider";

export function CartLines() {
  const { cart, setQuantity, busy } = useShop();
  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {cart.lines.map((l) => (
          <motion.li key={l.id} layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.2 }} className="flex gap-3 py-4">
            {l.image && <Image src={l.image} alt="" width={64} height={64} className="size-16 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="flex items-start gap-2 font-semibold leading-snug"><DietMark diet={l.diet} className="mt-0.5" />{l.name}</p>
              {l.options.length > 0 && <p className="mt-0.5 text-sm text-muted">{l.options.map((o) => o.name).join(", ")}</p>}
              {l.instructions && <p className="mt-0.5 text-sm text-muted">“{l.instructions}”</p>}
              {l.surplusOfferId && <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-green-ink"><Leaf className="size-3.5" aria-hidden />Surplus portion</p>}
              {l.issue && <p role="alert" className="mt-1 text-sm font-medium text-red">{l.issue}</p>}
              <div className="mt-2 flex items-center justify-between gap-2">
                <Stepper value={l.quantity} busy={busy} onChange={(n) => setQuantity(l.id, n)} label={l.name} />
                <span className="tnum text-right font-semibold">{l.listPrice > l.unitPrice && <s className="mr-1.5 text-sm font-normal text-muted">{rupees(l.listPrice * l.quantity)}</s>}{rupees(l.unitPrice * l.quantity)}</span>
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

export function CouponBox() {
  const { cart, coupons, applyCoupon, busy } = useShop();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const apply = async (c: string | null) => { const problem = await applyCoupon(c); setError(problem); if (!problem) setCode(""); };
  if (cart.coupon) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-3.5">
        <div className="flex items-center gap-3">
          <BadgePercent className={cart.coupon.applied ? "size-5 text-green" : "size-5 text-muted"} aria-hidden />
          <p className="min-w-0 flex-1 text-sm"><strong className="font-semibold">{cart.coupon.code}</strong> {cart.coupon.applied ? (cart.totals.discount ? `saves you ${rupees(cart.totals.discount)}` : "gives you free delivery") : ""}
            {cart.coupon.message && <span className="block text-amber-ink">{cart.coupon.message}</span>}</p>
          <Button variant="ghost" size="icon-sm" aria-label="Remove coupon" disabled={busy} onClick={() => apply(null)}><X aria-hidden /></Button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void apply(code.trim()); }}>
        <Input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(null); }} placeholder="Coupon code" aria-label="Coupon code" aria-invalid={error ? true : undefined} maxLength={30} />
        <Button type="submit" variant="outline" disabled={busy || !code.trim()}>Apply</Button>
      </form>
      {error && <p role="alert" className="mt-1.5 text-sm text-red">{error}</p>}
      {coupons.length > 0 && (
        <ul className="mt-2.5 grid gap-1.5">
          {coupons.map((c) => (
            <li key={c.code}><button type="button" disabled={busy} onClick={() => apply(c.code)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-subtle"><span className="min-w-0 text-muted">{c.description}</span><span className="shrink-0 rounded-md border border-dashed border-muted px-2 py-0.5 font-semibold">{c.code}</span></button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TotalsList({ totals, couponCode }: { totals: Totals; couponCode?: string | null }) {
  const rows: [string, string, string?][] = [["Item total", rupees(totals.subtotal)]];
  if (totals.discount) rows.push([couponCode ? `Discount (${couponCode})` : "Discount", `−${rupees(totals.discount)}`, "text-green-ink"]);
  rows.push(["Delivery fee", totals.deliveryFee ? rupees(totals.deliveryFee) : "Free", totals.deliveryFee ? undefined : "text-green-ink"], ["GST (5% on food)", rupees(totals.tax)]);
  return (
    <dl className="tnum grid gap-1.5">
      {rows.map(([k, v, c]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className={c}>{v}</dd></div>)}
      <div className="mt-1.5 flex justify-between gap-4 border-t border-line pt-3 text-lg font-semibold"><dt>To pay</dt><dd>{rupees(totals.total)}</dd></div>
    </dl>
  );
}
export function FreeDeliveryNudge() {
  const { cart } = useShop();
  if (cart.freeDeliveryGap == null) return null;
  return <p className="flex items-center gap-2.5 rounded-2xl bg-green-soft px-4 py-3 text-sm font-medium text-green-ink"><Bike className="size-5 shrink-0" aria-hidden />Add {rupees(cart.freeDeliveryGap)} more for free delivery.</p>;
}

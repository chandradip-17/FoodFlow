"use client";
import Image from "@/components/photo";
import Link from "next/link";
import { useState } from "react";
import { Check, Clock, Plus, ShoppingBag } from "lucide-react";
import type { BundleView } from "@/server/services/meals";
import { rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { DietMark, Rating } from "../ui/bits";
import { Button } from "../ui/button";
import { useShop } from "./provider";

/** Where the money goes. Text carries every number; the bar only shows proportion. */
export function BudgetBar({ totals, remaining }: { totals: BundleView["totals"]; remaining: number | null }) {
  const parts = [
    { label: "Food", value: totals.subtotal - totals.discount, cls: "bg-brand" },
    { label: "Delivery", value: totals.deliveryFee, cls: "bg-ink" },
    { label: "GST", value: totals.tax, cls: "bg-muted" },
    ...(remaining != null ? [{ label: "Left over", value: Math.max(0, remaining), cls: "bg-green" }] : []),
  ];
  return (
    <div>
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">{parts.filter((p) => p.value > 0).map((p) => <span key={p.label} className={p.cls} style={{ flexGrow: p.value, flexBasis: 0 }} />)}</div>
      <dl className="tnum mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-2 text-sm">
        {parts.map((p) => <div key={p.label}><dt className="flex items-center gap-1.5 text-muted"><span aria-hidden className={cn("h-2.5 w-1 rounded-full", p.cls)} />{p.label}</dt><dd className="font-semibold">{p.value || p.label !== "Delivery" ? rupees(p.value) : "Free"}</dd></div>)}
      </dl>
    </div>
  );
}

export function BundleCard({ bundle, source, best, compact }: { bundle: BundleView; source: "mealmate" | "builder"; best?: boolean; compact?: boolean }) {
  const { add, busy } = useShop();
  const [open, setOpen] = useState(!compact);
  const { restaurant: r, totals } = bundle;
  return (
    <article className="overflow-hidden rounded-card border border-line bg-surface">
      <header className="flex items-start justify-between gap-3 p-4 pb-3">
        <div className="min-w-0">
          {best && <p className="text-sm font-semibold text-brand-ink">Best match</p>}
          <h3 className="font-semibold leading-snug"><Link href={`/restaurants/${r.slug}`} className="underline-offset-4 hover:underline">{r.name}</Link></h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted"><Rating value={r.rating} className="text-ink" /><span className="tnum flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{bundle.etaMinutes} min</span></p>
        </div>
        <p className="tnum shrink-0 text-right text-xl font-semibold">{rupees(totals.total)}<span className="block text-xs font-normal text-muted">all included</span></p>
      </header>
      {!open ? (
        <div className="px-4 pb-4">
          <p className="text-sm text-muted">{bundle.lines.map((l) => (l.quantity > 1 ? `${l.quantity} × ${l.name}` : l.name)).join(", ")}</p>
          <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => setOpen(true)}>See details</Button><AddBundle /></div>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {bundle.lines.map((l) => (
              <li key={l.menuItemId + (l.surplusOfferId ?? "")} className="flex items-center gap-3 px-4 py-2.5">
                {l.image && <Image src={l.image} alt="" width={48} height={48} className="size-12 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="flex items-start gap-1.5 text-[0.95rem] font-medium leading-snug"><DietMark diet={l.diet} className="mt-0.5 size-3.5" /><span>{l.quantity > 1 && <span className="tnum">{l.quantity} × </span>}{l.name}</span></p>
                  {l.reasons[0] && <p className="text-sm text-muted">{l.reasons[0]}</p>}
                </div>
                <span className="tnum text-sm font-semibold">{rupees(l.unitPrice * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="grid gap-4 p-4">
            <BudgetBar totals={totals} remaining={bundle.remaining} />
            <ul className="grid gap-1 text-sm">{bundle.reasons.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-green" aria-hidden />{x}</li>)}</ul>
            <AddBundle full />
          </div>
        </>
      )}
    </article>
  );
  function AddBundle({ full }: { full?: boolean }) {
    return (
      <Button size={full ? "md" : "sm"} className={full ? "w-full" : undefined} disabled={busy} onClick={() => add(bundle.lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, optionIds: l.optionIds, surplusOfferId: l.surplusOfferId })), { source, open: true })}>
        {full ? <ShoppingBag aria-hidden /> : <Plus aria-hidden />}{full ? "Add this meal to cart" : "Add meal"}
      </Button>
    );
  }
}

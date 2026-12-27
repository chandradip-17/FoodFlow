"use client";
import { useState } from "react";
import { Bike, Check, Clock, X } from "lucide-react";
import type { OrderRow } from "@/server/services/orders";
import { api } from "@/lib/api";
import { orderCode, rupees, time } from "@/lib/format";
import type { OrderStatus } from "@/lib/order-status";
import { useAction } from "../shop/order-actions";
import { Badge, Card, DietMark, StatusBadge } from "../ui/bits";
import { Button } from "../ui/button";
import { Select, Switch } from "../ui/form";

export function StoreSwitches(p: { isOpen: boolean; sustainablePackaging: boolean }) {
  const { busy, run } = useAction();
  const row = (key: keyof typeof p, label: string, detail: string) => <div className="flex items-center justify-between gap-4"><div><p id={key} className="font-medium">{label}</p><p className="text-sm text-muted">{detail}</p></div><Switch aria-labelledby={key} checked={p[key]} disabled={busy} onCheckedChange={(v) => run(() => api("/partner/storefront", "PATCH", { [key]: v }))} /></div>;
  return <div className="grid gap-4">{row("isOpen", p.isOpen ? "Taking orders" : "Closed", p.isOpen ? "Customers can order now." : "Customers can browse but not order.")}{row("sustainablePackaging", "Sustainable packaging", "Compostable or recyclable. Shown on your page.")}</div>;
}

export function OrderCard({ order: o }: { order: OrderRow }) {
  const { busy, run } = useAction();
  const [prep, setPrep] = useState(o.prepMinutes);
  const [declining, setDeclining] = useState(false);
  const move = (status: OrderStatus, extra = {}) => run(() => api(`/partner/orders/${o.id}`, "PATCH", { status, ...extra }));
  const times = [...new Set([10, 15, 20, 25, 30, 45, 60, o.prepMinutes])].sort((a, b) => a - b);
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3"><div><h3 className="tnum text-lg font-semibold leading-tight">{orderCode(o.number)}</h3><p className="text-sm text-muted">{o.customer}, {time(o.createdAt)}</p></div><StatusBadge status={o.status} /></div>
      <ul className="my-3 grid gap-2 border-y border-line py-3">{o.items.map((i) => <li key={i.id} className="flex gap-2"><DietMark diet={i.diet} className="mt-1 size-3.5" /><div className="min-w-0"><p className="leading-snug"><strong className="tnum font-semibold">{i.quantity} × </strong>{i.name}{i.surplus && <Badge tone="green" className="ml-2">Surplus</Badge>}</p>{i.options.length > 0 && <p className="text-sm text-muted">{i.options.map((x) => x.name).join(", ")}</p>}{i.instructions && <p className="text-sm font-medium text-amber-ink">“{i.instructions}”</p>}</div></li>)}</ul>
      <p className="flex flex-wrap justify-between gap-2 text-sm"><span className="tnum font-semibold">{rupees(o.total)}</span><span className="text-muted">{o.paymentStatus === "paid" ? "Paid online" : "Cash on delivery"}{o.noCutlery && ", no cutlery"}</span></p>
      <div className="mt-4 empty:hidden">
        {o.status === "placed" && (declining ? (
          <div className="grid gap-2"><p className="text-sm">Decline this order? The customer is told and refunded.</p><div className="flex gap-2"><Button size="sm" variant="danger" loading={busy} onClick={() => move("rejected", { note: "Declined by the restaurant" })}>Decline order</Button><Button size="sm" variant="ghost" onClick={() => setDeclining(false)}>Go back</Button></div></div>
        ) : (
          <div className="grid gap-2.5"><label className="flex items-center justify-between gap-3 text-sm font-medium">Ready in<Select className="w-32" value={prep} onChange={(e) => setPrep(Number(e.target.value))}>{times.map((m) => <option key={m} value={m}>{m} minutes</option>)}</Select></label><div className="flex gap-2"><Button className="flex-1" loading={busy} onClick={() => move("confirmed", { prepMinutes: prep })}>{!busy && <Check aria-hidden />}Accept</Button><Button variant="outline" size="icon" aria-label={`Decline ${orderCode(o.number)}`} onClick={() => setDeclining(true)}><X aria-hidden /></Button></div></div>
        ))}
        {o.status === "confirmed" && <Button className="w-full" loading={busy} onClick={() => move("preparing")}>Start cooking</Button>}
        {o.status === "preparing" && <Button className="w-full" loading={busy} onClick={() => move("ready")}>Mark as ready</Button>}
        {o.status === "ready" && <p className="flex items-center gap-2 text-sm text-muted"><Clock className="size-4" aria-hidden />Waiting for the rider to collect</p>}
        {o.status === "out_for_delivery" && <p className="flex items-center gap-2 text-sm text-muted"><Bike className="size-4" aria-hidden />With the rider</p>}
      </div>
    </Card>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { Banknote, Check, LocateFixed, MapPin, Navigation, Phone, Store } from "lucide-react";
import { toast } from "sonner";
import type { PartnerDelivery } from "@/server/services/delivery";
import { api, messageOf } from "@/lib/api";
import { orderCode, plural, rupees, time } from "@/lib/format";
import { RouteMap } from "../route-map";
import { useAction } from "../shop/order-actions";
import { Badge, Card, StatusBadge } from "../ui/bits";
import { Button, buttonStyles } from "../ui/button";
import { Switch } from "../ui/form";

export function OnlineSwitch({ online }: { online: boolean }) {
  const { busy, run } = useAction();
  return <div className="flex items-center gap-3 rounded-full border border-line bg-surface py-2 pl-5 pr-2.5"><span id="online" className="font-semibold">{online ? "Online" : "Offline"}</span><Switch aria-labelledby="online" checked={online} disabled={busy} onCheckedChange={(v) => run(() => api("/delivery/status", "PATCH", { isOnline: v }), v ? "You are online. New offers will ring." : "You are offline")} /></div>;
}
/** Real device location, only while switched on. Without it the customer sees clearly labelled simulated movement. */
function ShareLocation() {
  const [on, setOn] = useState(false);
  const watch = useRef<number>(undefined), last = useRef(0);
  const stop = () => { if (watch.current !== undefined) navigator.geolocation.clearWatch(watch.current); watch.current = undefined; };
  useEffect(() => stop, []);
  const toggle = (v: boolean) => {
    setOn(v);
    if (!v) return stop();
    if (!navigator.geolocation) { setOn(false); return void toast.error("This device cannot share its location."); }
    watch.current = navigator.geolocation.watchPosition(({ coords }) => { if (Date.now() - last.current < 5000) return; last.current = Date.now(); api("/delivery/position", "POST", { lat: coords.latitude, lng: coords.longitude }).catch((e) => toast.error(messageOf(e), { id: "loc" })); },
      () => { toast.error("Location is blocked. Allow it in your browser to share it."); setOn(false); stop(); }, { enableHighAccuracy: true });
  };
  return <div className="flex items-center justify-between gap-4 rounded-2xl bg-subtle px-4 py-3"><span id="share" className="flex items-center gap-2.5 text-sm font-medium"><LocateFixed className="size-4.5 text-muted" aria-hidden />Share my live location with the customer</span><Switch aria-labelledby="share" checked={on} onCheckedChange={toggle} /></div>;
}
export function DeliveryCard({ d, map = true }: { d: PartnerDelivery; map?: boolean }) {
  const { busy, run } = useAction();
  const [cash, setCash] = useState(false);
  const answer = (accept: boolean) => run(() => api(`/delivery/assignments/${d.id}`, "PATCH", { accept }), accept ? "Accepted. Head to the restaurant." : "Declined");
  const move = (status: string, ok: string) => run(() => api(`/delivery/orders/${d.orderId}`, "PATCH", { status }), ok);
  const target = d.status === "picked_up" ? d.drop : d.pickup;
  const stop = (Icon: typeof Store, label: string, title: string, line: string | null) => <li className="flex gap-3"><Icon className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden /><div className="min-w-0"><p className="text-sm text-muted">{label}</p><p className="font-semibold">{title}</p>{line && <p className="text-[0.95rem] text-muted">{line}</p>}</div></li>;
  return (
    <Card className="overflow-hidden">
      {map && d.status !== "offered" && <RouteMap className="h-60 rounded-none border-0 border-b" from={d.pickup} to={d.drop} fromLabel={d.pickup.name} toLabel={d.drop.area} trip={d.status === "picked_up" ? { pickedUpAt: d.pickedUpAt!, delivered: false } : null} />}
      <div className="grid gap-4 p-5">
        <div className="flex items-start justify-between gap-3"><div><h3 className="tnum text-xl font-semibold leading-tight">{orderCode(d.number)}</h3><p className="text-sm text-muted">{plural(d.items, "item")}, {d.km} km{d.etaAt && `, due ${time(d.etaAt)}`}</p></div><div className="text-right"><p className="tnum text-xl font-semibold text-green-ink">{rupees(d.payout)}</p>{d.status === "offered" ? <Badge tone="brand">New offer</Badge> : <StatusBadge status={d.orderStatus} />}</div></div>
        <ul className="grid gap-3">{stop(Store, "Collect from", d.pickup.name, d.pickup.line)}{stop(MapPin, "Deliver to", d.status === "offered" ? d.drop.area : `${d.customer.name}, ${d.drop.area}`, d.drop.line ? d.drop.line + (d.drop.landmark ? `, ${d.drop.landmark}` : "") : "Full address after you accept")}</ul>
        {(d.contactless || d.note) && d.status !== "offered" && <p className="rounded-xl bg-amber-soft px-4 py-2.5 text-sm text-amber-ink">{d.contactless && "Leave it at the door. "}{d.note && `“${d.note}”`}</p>}
        {d.collectCash > 0 && <p className="flex items-center gap-2 font-medium"><Banknote className="size-5 text-green" aria-hidden />Collect {rupees(d.collectCash)} in cash</p>}
        {d.status === "offered" ? <div className="flex gap-2"><Button className="flex-1" loading={busy} onClick={() => answer(true)}>Accept delivery</Button><Button variant="outline" disabled={busy} onClick={() => answer(false)}>Decline</Button></div> : (
          <div className="grid gap-3">
            {d.status === "picked_up" && <ShareLocation />}
            <div className="flex flex-wrap gap-2"><a className={buttonStyles({ variant: "outline", size: "sm" })} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`}><Navigation aria-hidden />Directions</a>{d.customer.phone && <a className={buttonStyles({ variant: "outline", size: "sm" })} href={`tel:+91${d.customer.phone}`}><Phone aria-hidden />Call {d.customer.name}</a>}</div>
            {d.status === "accepted" && (d.orderStatus === "ready" ? <Button size="lg" loading={busy} onClick={() => move("out_for_delivery", "Collected. Ride safely.")}>I have collected it</Button> : <p role="status" className="rounded-xl bg-subtle px-4 py-3 text-muted">The kitchen is still working on it. You can collect once it is marked ready.</p>)}
            {d.status === "picked_up" && <>{d.collectCash > 0 && <label className="flex items-center gap-3 font-medium"><input type="checkbox" className="size-5 accent-brand" checked={cash} onChange={(e) => setCash(e.target.checked)} />I collected {rupees(d.collectCash)}</label>}<Button size="lg" loading={busy} disabled={d.collectCash > 0 && !cash} onClick={() => move("delivered", "Delivered. Nice work.")}>{!busy && <Check aria-hidden />}Mark as delivered</Button></>}
          </div>
        )}
      </div>
    </Card>
  );
}

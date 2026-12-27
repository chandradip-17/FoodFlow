import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FlaskConical, Phone } from "lucide-react";
import { RouteMap } from "@/components/route-map";
import { AdvanceButton, CancelButton, ReviewForm } from "@/components/shop/order-actions";
import { Eta, PlacedBanner, Timeline } from "@/components/shop/tracker";
import { Card } from "@/components/ui/bits";
import { buttonStyles } from "@/components/ui/button";
import { orderCode, rupees, time } from "@/lib/format";
import { ACTIVE } from "@/lib/order-status";
import { pageUser } from "@/server/auth/session";
import { isDemo } from "@/server/env";
import { orNotFound } from "@/server/page-guard";
import { getOrder } from "@/server/services/orders";

export const metadata: Metadata = { title: "Track your order" };
export default async function Track({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> }) {
  const { id } = await params;
  const user = await pageUser("customer", `/track/${id}`);
  const o = await orNotFound(getOrder(id, { role: "customer", id: user.id }));
  if (o.status === "pending_payment") redirect(`/orders/${id}`);
  const live = ACTIVE.includes(o.status), moving = o.status === "out_for_delivery", done = o.status === "delivered";
  const rider = o.rider;
  const shared = moving && rider?.lat != null && rider.lng != null && rider.locatedAt && rider.pickedUpAt && rider.locatedAt > rider.pickedUpAt ? { lat: rider.lat, lng: rider.lng, at: rider.locatedAt } : null;
  return (
    <div className="wrap pt-8">
      {(await searchParams).placed && o.status === "placed" && <PlacedBanner code={orderCode(o.number)} restaurant={o.restaurant.name} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted">{orderCode(o.number)} from <Link href={`/restaurants/${o.restaurant.slug}`} className="font-semibold text-ink underline underline-offset-4">{o.restaurant.name}</Link></p>
          <h1 className="display mt-1 text-4xl md:text-5xl">{done ? `Delivered at ${time(o.deliveredAt!)}` : live && o.etaAt ? <Eta at={o.etaAt} /> : o.status === "rejected" ? "The restaurant could not take this order" : "This order was cancelled"}</h1>
        </div>
        <div className="flex items-center gap-2">{o.status === "placed" && <CancelButton orderId={o.id} />}<Link href={`/orders/${o.id}`} className={buttonStyles({ variant: "outline", size: "sm" })}>Receipt</Link></div>
      </div>
      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid gap-5">
          <RouteMap className="h-72 md:h-[27rem]" from={o.restaurant} to={o.address} fromLabel={o.restaurant.name} toLabel={o.address.label} trip={(moving || done) && rider?.pickedUpAt ? { pickedUpAt: rider.pickedUpAt, delivered: done, live: shared } : null} />
          <p className="-mt-2 flex items-start gap-2 text-sm text-muted"><FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />{shared ? "Showing the location your rider is sharing." : moving ? "Simulated movement: the rider follows a sample route, sped up to about a minute." : "The route line is illustrative. Rider movement starts after pickup."}</p>
          {rider && (
            <Card className="flex items-center gap-4 p-5">
              <span aria-hidden className="grid size-13 shrink-0 place-items-center rounded-full bg-brand-soft text-lg font-bold text-brand-ink">{rider.name[0]}</span>
              <div className="min-w-0 flex-1"><p className="font-semibold">{rider.name}</p><p className="text-sm text-muted">{rider.vehicle}, {rider.plate}</p></div>
              {live && rider.phone && <a href={`tel:+91${rider.phone}`} className={buttonStyles({ variant: "outline", size: "sm" })}><Phone aria-hidden />Call</a>}
            </Card>
          )}
          {done && !o.review && <Card className="p-6"><ReviewForm orderId={o.id} restaurant={o.restaurant.name} /></Card>}
        </div>
        <div className="grid gap-5">
          <Card className="p-6"><Timeline status={o.status} history={o.history} /></Card>
          {isDemo() && live && <Card className="grid gap-3 border-dashed p-5"><p className="text-sm text-muted"><strong className="font-semibold text-ink">Demo control.</strong> Act from the restaurant and rider portals, or let the simulator do their next step.</p><div className="flex flex-wrap gap-2"><AdvanceButton orderId={o.id} /><Link href="/demo" className={buttonStyles({ variant: "ghost", size: "sm" })}>Control room</Link></div></Card>}
          <Card className="p-5"><h2 className="font-semibold">Your order</h2><ul className="mt-2 grid gap-1 text-muted">{o.items.map((i) => <li key={i.id} className="flex justify-between gap-3"><span>{i.quantity} × {i.name}</span></li>)}</ul><p className="tnum mt-3 flex justify-between border-t border-line pt-3 font-semibold"><span>{o.paymentMethod === "cod" && !done ? "Pay the rider" : "Total"}</span>{rupees(o.total)}</p><p className="mt-3 text-sm text-muted">Delivering to {o.address.label}: {o.address.line1}, {o.address.area}</p></Card>
        </div>
      </div>
    </div>
  );
}

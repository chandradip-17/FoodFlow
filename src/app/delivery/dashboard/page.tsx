import type { Metadata } from "next";
import Link from "next/link";
import { DeliveryCard, OnlineSwitch } from "@/components/portal/delivery-controls";
import { PageHead, Panel, Stat, Table } from "@/components/portal/parts";
import { Card } from "@/components/ui/bits";
import { buttonStyles } from "@/components/ui/button";
import { dayTime, orderCode, rupees } from "@/lib/format";
import { pageUser } from "@/server/auth/session";
import { partnerDeliveries, partnerSummary } from "@/server/services/delivery";
export const metadata: Metadata = { title: "Overview" };
export default async function Page() {
  const user = await pageUser("delivery", "/delivery/dashboard");
  const [s, live, past] = await Promise.all([partnerSummary(user.id), partnerDeliveries(user.id, "live"), partnerDeliveries(user.id, "history")]);
  return (
    <><PageHead title={`Hello, ${user.name.split(" ")[0]}`} intro={s.partner.isOnline ? "You are getting new offers." : "Go online to get offers."}><OnlineSwitch online={s.partner.isOnline} /></PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-6"><p className="text-muted">Earned today</p><p className="text-5xl font-semibold tracking-tight">{rupees(s.today.pay)}</p><dl className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5"><Stat label="Delivered today" value={s.today.n} /><Stat label="Last 7 days" value={rupees(s.week.pay)} /><Stat label="Trips, 7 days" value={s.week.n} /></dl><p className="mt-5 text-sm text-muted">{s.partner.vehicle}, {s.partner.plate}</p></Card>
        {live.length ? <div className="grid gap-3"><DeliveryCard key={live[0].id + live[0].status + live[0].orderStatus} d={live[0]} map={false} />{live.length > 1 && <Link href="/delivery/assignments" className={buttonStyles({ variant: "outline" })}>See all {live.length} deliveries</Link>}</div> : <Panel title="Nothing to deliver right now"><p className="text-muted">{s.partner.isOnline ? "Offers ring and appear here as soon as a kitchen confirms an order." : "You are offline, so orders go to other riders."}</p></Panel>}
        <Panel title="Recent deliveries" className="lg:col-span-2">{past.length ? <Table caption="Delivery history" head={["Order", "From", "To", { label: "Distance", right: true }, { label: "Earned", right: true }]}>{past.slice(0, 12).map((d) => <tr key={d.id}><td><span className="tnum font-semibold">{orderCode(d.number)}</span><span className="block text-sm text-muted">{d.deliveredAt && dayTime(d.deliveredAt)}</span></td><td>{d.pickup.name}</td><td>{d.drop.area}</td><td className="tnum text-right">{d.km} km</td><td className="tnum text-right font-semibold">{rupees(d.payout)}</td></tr>)}</Table> : <p className="text-muted">Your completed trips will be listed here.</p>}</Panel>
      </div></>
  );
}

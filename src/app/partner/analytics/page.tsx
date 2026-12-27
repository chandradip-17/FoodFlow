import type { Metadata } from "next";
import Link from "next/link";
import { HourChart } from "@/components/portal/charts";
import { BarList, GreenScore, PageHead, Panel, Table } from "@/components/portal/parts";
import { Badge } from "@/components/ui/bits";
import { buttonStyles } from "@/components/ui/button";
import { day, hourLabel, plural, rupees } from "@/lib/format";
import { pageUser } from "@/server/auth/session";
import { demandInsights, greenScore, menuForPartner, restaurantOf } from "@/server/services/partner";
export const metadata: Metadata = { title: "Demand" };
export default async function Page() {
  const user = await pageUser("restaurant", "/partner/analytics");
  const r = await restaurantOf(user.id);
  const [d, menu] = await Promise.all([demandInsights(r.id), menuForPartner(r.id)]);
  const peak = [...d.hourly].sort((a, b) => b.orders - a.orders)[0];
  const f = d.forecast;
  const weekday = f.date.toLocaleDateString("en-IN", { weekday: "long", timeZone: "Asia/Kolkata" });
  const short = f.dishes.filter((x) => x.short);
  return (
    <>
      <PageHead title="Demand" intro="The last 28 days of delivered orders, and what they suggest for tomorrow." />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title={peak ? `Busiest hour: ${hourLabel(peak.hour)}` : "Busiest hours"} note="Delivered orders by the hour they were placed"><HourChart hours={d.hourly} title="Orders by hour" /></Panel>
        <Panel title={`Tomorrow: about ${Math.round(f.total)} orders`} note={<><Badge tone="amber" className="mr-2">Forecast</Badge>Average of the last {plural(f.samples, weekday)}{f.simulated && ", including sample orders"}. An estimate, not a promise.</>}><HourChart hours={f.hours} title={`Forecast orders for ${day(f.date)}`} /></Panel>
        <Panel title="Can you cover tomorrow?" note="Expected portions against current stock" action={<Link href="/partner/inventory" className={buttonStyles({ variant: "ghost", size: "sm" })}>Update stock</Link>}>
          {f.dishes.length ? <><Table caption="Expected portions tomorrow" head={["Dish", { label: "Expected", right: true }, { label: "In stock", right: true }, ""]}>{f.dishes.map((x) => <tr key={x.name}><td className="max-w-44 truncate">{x.name}</td><td className="tnum text-right">{x.expected}</td><td className="tnum text-right">{x.stock}</td><td className="text-right">{x.short ? <Badge tone="amber">{x.expected - x.stock} short</Badge> : <span className="text-sm text-muted">Covered</span>}</td></tr>)}</Table>{short.length === 0 && <p className="mt-3 text-sm text-muted">Current stock covers a normal {weekday}.</p>}</> : <p className="text-muted">Not enough orders yet to estimate.</p>}
        </Panel>
        <div className="grid gap-5">
        <Panel title="Running low" note="At or under the level you set">
          {d.lowStock.length ? <ul className="divide-y divide-line">{d.lowStock.map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0 truncate font-medium">{x.name}</span><Badge tone={x.stock ? "amber" : "red"}>{x.stock ? `${x.stock} left` : "Sold out"}</Badge></li>)}</ul> : <p className="text-muted">Everything is well stocked.</p>}
        </Panel>
        <Panel title="Sales by category"><BarList rows={d.categories.map((c) => ({ label: c.category, value: c.revenue, display: rupees(c.revenue) }))} /></Panel>
        </div>
        <Panel title="Popular dishes" note="Portions sold"><BarList rows={d.topDishes.map((t) => ({ label: t.name, value: t.quantity, display: String(t.quantity) }))} /></Panel>
        <Panel title="Green Score"><GreenScore {...greenScore({ sustainablePackaging: r.sustainablePackaging, hasLiveOffers: menu.items.some((i) => i.surplus), portionsRescued: d.surplus.portions })} stats={d.surplus} /></Panel>
      </div>
    </>
  );
}

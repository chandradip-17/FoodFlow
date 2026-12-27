import type { Metadata } from "next";
import Link from "next/link";
import { TrendChart } from "@/components/portal/charts";
import { BarList, PageHead, Panel, RangeTabs, Stat, Table } from "@/components/portal/parts";
import { Card, Rating } from "@/components/ui/bits";
import { day, plural, rupees } from "@/lib/format";
import { ORDER_STATUSES, STATUS_LABEL } from "@/lib/order-status";
import { pageUser } from "@/server/auth/session";
import { platformOverview } from "@/server/services/admin";
export const metadata: Metadata = { title: "Overview" };
export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await pageUser("admin", "/admin/dashboard");
  const days = (await searchParams).days === "7" ? 7 : 28;
  const d = await platformOverview(days);
  return (
    <>
      <PageHead title="Platform overview"><RangeTabs days={days} path="/admin/dashboard" /></PageHead>
      {d.pending > 0 && <Link href="/admin/restaurants?status=pending" className="mb-5 flex items-center justify-between rounded-2xl bg-amber-soft px-5 py-3.5 font-medium text-amber-ink"><span>{plural(d.pending, "restaurant")} waiting for approval</span><span className="underline underline-offset-4">Review</span></Link>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="min-w-0 p-5 md:p-6">
          <p className="text-muted">FoodFlow commission</p><p className="text-5xl font-semibold tracking-tight">{rupees(Math.round(d.commission / 100) * 100)}</p>
          <p className="mt-1.5 text-sm text-muted">From {rupees(d.sales)} of food sales after discounts</p>
          <dl className="my-6 grid grid-cols-2 gap-5 border-y border-line py-5 sm:grid-cols-4"><Stat label="Customers paid" value={rupees(d.gmv)} /><Stat label="Delivered orders" value={d.orders.toLocaleString("en-IN")} /><Stat label="In progress now" value={d.live} /><Stat label="Customers" value={d.customers}><span className="text-sm text-muted">{plural(d.riders, "rider")}</span></Stat></dl>
          <h2 className="mb-3 font-semibold">Order value by day <span className="ml-1 text-sm font-normal text-muted">Today is still in progress</span></h2><TrendChart title="Order value by day" days={d.daily.map((x) => ({ day: x.day, value: x.gmv }))} />
        </Card>
        <div className="grid content-start gap-5">
          <Panel title="Orders by status"><BarList rows={ORDER_STATUSES.flatMap((s) => { const n = d.statuses.find((x) => x.status === s)?.n ?? 0; return n ? [{ label: STATUS_LABEL[s], value: n, display: String(n) }] : []; })} empty="No orders in this period." /></Panel>
          <Panel title="Food rescued" note="All time, from portion weights restaurants enter"><p className="text-3xl font-semibold text-green-ink">{(d.green.grams / 1000).toFixed(1)} kg</p><p className="mt-1 text-muted">{d.green.portions} surplus portions, {plural(d.green.customers, "customer")}</p><p className="mt-2 text-sm text-muted">An estimate.{d.green.simulated > 0 && " Includes sample orders."} Carbon is not calculated.</p></Panel>
        </div>
        <Panel title="Restaurant performance" className="lg:col-span-2"><Table caption="Restaurant performance" head={["Restaurant", "Rating", { label: "Orders", right: true }, { label: "Cancelled or declined", right: true }, { label: "Food sales", right: true }, { label: "Commission", right: true }]}>{d.restaurants.map((r) => <tr key={r.id}><td><Link href={`/restaurants/${r.slug}`} className="font-medium underline-offset-4 hover:underline">{r.name}</Link></td><td><Rating value={r.rating} /></td><td className="tnum text-right">{r.orders}</td><td className="tnum text-right">{r.cancelled}</td><td className="tnum text-right">{rupees(r.sales)}</td><td className="tnum text-right font-semibold">{rupees(Math.round(r.commission / 100) * 100)}</td></tr>)}</Table></Panel>
        <Panel title="Latest feedback" className="lg:col-span-2"><ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">{d.feedback.map((x) => <li key={x.id}><Rating value={x.rating} /><p className="mt-1">{x.comment}</p><p className="mt-1 text-sm text-muted">{x.customer} on {x.restaurant}, {day(x.createdAt)}</p></li>)}</ul></Panel>
      </div>
    </>
  );
}

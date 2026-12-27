import type { Metadata } from "next";
import Image from "@/components/photo";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { TrendChart } from "@/components/portal/charts";
import { StoreSwitches } from "@/components/portal/partner-controls";
import { Delta, GreenScore, PageHead, Panel, RangeTabs, Stat } from "@/components/portal/parts";
import { Card, StatusBadge } from "@/components/ui/bits";
import { buttonStyles } from "@/components/ui/button";
import { orderCode, plural, rupees, time } from "@/lib/format";
import { ACTIVE } from "@/lib/order-status";
import { pageUser } from "@/server/auth/session";
import { orders } from "@/server/db/schema";
import { listOrders } from "@/server/services/orders";
import { dashboard, greenScore, greenStats, menuForPartner, restaurantOf } from "@/server/services/partner";

export const metadata: Metadata = { title: "Overview" };
export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = await pageUser("restaurant", "/partner/dashboard");
  const r = await restaurantOf(user.id);
  const days = (await searchParams).days === "7" ? 7 : 28;
  const [d, live, green, menu] = await Promise.all([dashboard(r.id, days), listOrders({ restaurantId: r.id, statuses: ACTIVE, size: 5 }), greenStats(eq(orders.restaurantId, r.id)), menuForPartner(r.id)]);
  const score = greenScore({ sustainablePackaging: r.sustainablePackaging, hasLiveOffers: menu.items.some((i) => i.surplus), portionsRescued: green.portions });
  return (
    <>
      <PageHead title="Overview"><RangeTabs days={days} path="/partner/dashboard" /></PageHead>
      <div className="grid gap-5 items-start lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="min-w-0 p-5 md:p-6">
          <p className="text-muted">Food sales after discounts</p>
          <p className="text-5xl font-semibold tracking-tight">{rupees(d.revenue)}</p>
          {d.previous && <div className="mt-1.5"><Delta now={d.revenue} before={d.previous.revenue} period={`previous ${days} days`} /></div>}
          <dl className="my-6 grid grid-cols-2 gap-5 border-y border-line py-5 sm:grid-cols-4">
            <Stat label="Delivered orders" value={d.orders}>{d.previous && <Delta now={d.orders} before={d.previous.orders} period="before" />}</Stat>
            <Stat label="Average order" value={rupees(Math.round(d.aov / 100) * 100)} />
            <Stat label="In progress now" value={d.active} />
            <Stat label="Rating" value={r.ratingCount ? r.ratingAvg.toFixed(1) : "New"}><span className="text-sm text-muted">{plural(r.ratingCount, "review")}</span></Stat>
          </dl>
          <h2 className="mb-3 font-semibold">Sales by day <span className="ml-1 text-sm font-normal text-muted">Today is still in progress</span></h2>
          <TrendChart title="Sales by day" days={d.daily.map((x) => ({ day: x.day, value: x.revenue }))} />
        </Card>
        <div className="grid content-start gap-5">
          <Panel title="Orders right now" action={<Link href="/partner/orders" className={buttonStyles({ variant: "ghost", size: "sm" })}>Open</Link>}>
            {live.orders.length ? <ul className="divide-y divide-line">{live.orders.map((o) => <li key={o.id} className="flex items-center justify-between gap-3 py-2.5"><span><span className="tnum font-semibold">{orderCode(o.number)}</span><span className="block text-sm text-muted">{time(o.createdAt)}</span></span><StatusBadge status={o.status} /></li>)}</ul> : <p className="text-muted">No open orders. New ones appear here instantly.</p>}
          </Panel>
          <Panel title="Storefront"><StoreSwitches isOpen={r.isOpen} sustainablePackaging={r.sustainablePackaging} /></Panel>
        </div>
        <Panel title="Best sellers" note={`By portions sold, last ${days} days`}>
          {d.topDishes.length ? <ol className="grid gap-x-8 sm:grid-cols-2">{d.topDishes.map((t) => <li key={t.name} className="flex items-center gap-3 border-t border-line py-3">{t.image && <Image src={t.image} alt="" width={44} height={44} className="size-11 rounded-xl object-cover" />}<span className="min-w-0 flex-1 truncate font-medium">{t.name}</span><span className="tnum text-right"><span className="block font-semibold">{t.quantity} sold</span><span className="text-sm text-muted">{rupees(t.revenue)}</span></span></li>)}</ol> : <p className="text-muted">Nothing sold in this period yet.</p>}
        </Panel>
        <Panel title="Green Score"><GreenScore {...score} stats={green} /></Panel>
      </div>
    </>
  );
}

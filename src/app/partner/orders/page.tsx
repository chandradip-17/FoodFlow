import type { Metadata } from "next";
import { BellRing } from "lucide-react";
import { OrderCard } from "@/components/portal/partner-controls";
import { PageHead, Panel, Table } from "@/components/portal/parts";
import { TableFilters } from "@/components/portal/table-filters";
import { EmptyState, Pager, StatusBadge } from "@/components/ui/bits";
import { dayTime, orderCode, rupees } from "@/lib/format";
import { ACTIVE, FINAL, ORDER_STATUSES, STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { pageUser } from "@/server/auth/session";
import { listOrders } from "@/server/services/orders";
import { restaurantOf } from "@/server/services/partner";

export const metadata: Metadata = { title: "Orders" };
const COLUMNS: { title: string; empty: string; statuses: OrderStatus[] }[] = [
  { title: "New", empty: "New orders ring and land here.", statuses: ["placed"] },
  { title: "In the kitchen", empty: "Nothing cooking.", statuses: ["confirmed", "preparing"] },
  { title: "Ready or on the way", empty: "Nothing waiting for a rider.", statuses: ["ready", "out_for_delivery"] },
];
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const user = await pageUser("restaurant", "/partner/orders");
  const p = await searchParams;
  const r = await restaurantOf(user.id);
  const status = (ORDER_STATUSES as readonly string[]).includes(p.status ?? "") ? (p.status as OrderStatus) : undefined;
  const [live, past] = await Promise.all([listOrders({ restaurantId: r.id, statuses: ACTIVE, size: 60 }), listOrders({ restaurantId: r.id, statuses: status ? [status] : FINAL, q: p.q, page: Number(p.page) || 1 })]);
  return (
    <>
      <PageHead title="Orders" intro="Updates as they happen. Leave this page open on the counter." />
      <div className="grid items-start gap-5 md:grid-cols-3">
        {COLUMNS.map((c) => {
          const list = live.orders.filter((o) => c.statuses.includes(o.status)).reverse();
          return <section key={c.title} aria-label={c.title} className="min-w-0 rounded-card bg-subtle p-3"><h2 className="flex items-center justify-between px-1.5 pb-3 pt-1 font-semibold">{c.title}<span className="tnum text-muted">{list.length}</span></h2>{list.length ? <div className="grid gap-3">{list.map((o) => <OrderCard key={o.id + o.status} order={o} />)}</div> : <p className="px-1.5 pb-6 pt-2 text-muted">{c.empty}</p>}</section>;
        })}
      </div>
      <Panel title="All orders" className="mt-8" action={<TableFilters search="Order number or customer" options={{ name: "status", label: "Status", all: "Completed and cancelled", values: ORDER_STATUSES.map((s) => [s, STATUS_LABEL[s]]) }} />}>
        {past.orders.length ? <Table caption="Orders" head={["Order", "Customer", "Items", "Status", { label: "Total", right: true }]}>{past.orders.map((o) => <tr key={o.id}><td><span className="tnum font-semibold">{orderCode(o.number)}</span><span className="block text-sm text-muted">{dayTime(o.createdAt)}</span></td><td>{o.customer}</td><td className="max-w-80 truncate">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</td><td><StatusBadge status={o.status} /></td><td className="tnum text-right font-semibold">{rupees(o.total)}</td></tr>)}</Table> : <EmptyState icon={BellRing} title="No orders match">Change the filter or search for something else.</EmptyState>}
        <Pager page={past.page} pages={past.pages} href={(n) => `/partner/orders?${new URLSearchParams({ ...(p.q && { q: p.q }), ...(status && { status }), page: String(n) })}`} />
      </Panel>
    </>
  );
}

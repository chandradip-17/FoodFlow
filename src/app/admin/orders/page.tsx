import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import { AdminCancel } from "@/components/portal/admin-controls";
import { PageHead, Panel, Table } from "@/components/portal/parts";
import { TableFilters } from "@/components/portal/table-filters";
import { EmptyState, Pager, StatusBadge } from "@/components/ui/bits";
import { dayTime, orderCode, plural, rupees } from "@/lib/format";
import { canTransition, ORDER_STATUSES, STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { pageUser } from "@/server/auth/session";
import { listOrders } from "@/server/services/orders";
export const metadata: Metadata = { title: "Orders" };
const PAY = { pending: "Not paid", paid: "Paid", failed: "Failed", refunded: "Refunded" };
const METHOD = { cod: "Cash", upi: "UPI", card: "Card" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await pageUser("admin", "/admin/orders");
  const p = await searchParams;
  const status = (ORDER_STATUSES as readonly string[]).includes(p.status ?? "") ? (p.status as OrderStatus) : undefined;
  const { orders, total, page, pages } = await listOrders({ q: p.q?.trim(), statuses: status ? [status] : undefined, page: Number(p.page) || 1, size: 15 });
  return (
    <><PageHead title="Orders" intro="Every order on the platform, live." />
      <Panel title={plural(total, "order")} action={<TableFilters search="Number, customer or restaurant" options={{ name: "status", label: "Status", all: "Every status", values: ORDER_STATUSES.map((s) => [s, STATUS_LABEL[s]]) }} />}>
        {orders.length ? <Table caption="Orders" head={["Order", "Customer", "Restaurant", "Status", "Payment", { label: "Total", right: true }, { label: "", right: true }]}>{orders.map((o) => <tr key={o.id}><td><span className="tnum font-semibold">{orderCode(o.number)}</span><span className="block text-sm text-muted">{dayTime(o.createdAt)}</span></td><td>{o.customer}<span className="block text-sm text-muted">{o.area}</span></td><td>{o.restaurant}</td><td><StatusBadge status={o.status} /></td><td>{METHOD[o.paymentMethod]}<span className="block text-sm text-muted">{PAY[o.paymentStatus]}</span></td><td className="tnum text-right font-semibold">{rupees(o.total)}</td><td className="text-right">{canTransition(o.status, "cancelled", "admin") && <AdminCancel id={o.id} code={orderCode(o.number)} />}</td></tr>)}</Table> : <EmptyState icon={ReceiptText} title="No order matches">Clear the search or pick another status.</EmptyState>}
        <Pager page={page} pages={pages} href={(n) => `/admin/orders?${new URLSearchParams({ ...(p.q && { q: p.q }), ...(status && { status }), page: String(n) })}`} />
      </Panel></>
  );
}

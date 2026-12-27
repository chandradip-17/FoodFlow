import type { Metadata } from "next";
import Link from "next/link";
import { Store } from "lucide-react";
import { CommissionCell, RestaurantAction } from "@/components/portal/admin-controls";
import { PageHead, Panel, Table } from "@/components/portal/parts";
import { TableFilters } from "@/components/portal/table-filters";
import { Badge, EmptyState, Rating } from "@/components/ui/bits";
import { plural } from "@/lib/format";
import { pageUser } from "@/server/auth/session";
import { listAllRestaurants } from "@/server/services/admin";
export const metadata: Metadata = { title: "Restaurants" };
const STATUS = { pending: ["amber", "Waiting"], approved: ["green", "Live"], suspended: ["red", "Suspended"] } as const;
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await pageUser("admin", "/admin/restaurants");
  const p = await searchParams;
  const rows = await listAllRestaurants({ q: p.q?.trim(), status: p.status && p.status in STATUS ? p.status : undefined });
  return (
    <><PageHead title="Restaurants" intro="Approve new kitchens, set commission, and take a restaurant offline if you need to." />
      <Panel title={plural(rows.length, "restaurant")} action={<TableFilters search="Name or area" options={{ name: "status", label: "Status", all: "Every status", values: [["pending", "Waiting"], ["approved", "Live"], ["suspended", "Suspended"]] }} />}>
        {rows.length ? <Table caption="Restaurants" head={["Restaurant", "Owner", { label: "Dishes", right: true }, "Rating", "Commission", "Status", { label: "", right: true }]}>{rows.map((r) => <tr key={r.id}><td>{r.status === "approved" ? <Link href={`/restaurants/${r.slug}`} className="font-medium underline-offset-4 hover:underline">{r.name}</Link> : <span className="font-medium">{r.name}</span>}<span className="block text-sm text-muted">{r.cuisines.join(", ")} in {r.area}</span></td><td>{r.owner ?? "None"}</td><td className="tnum text-right">{r.items}</td><td>{r.rating ? <Rating value={r.rating} /> : <span className="text-muted">New</span>}</td><td><CommissionCell id={r.id} name={r.name} bps={r.commissionBps} /></td><td><Badge tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Badge></td><td className="text-right"><RestaurantAction id={r.id} name={r.name} status={r.status} /></td></tr>)}</Table> : <EmptyState icon={Store} title="No restaurant matches">Clear the search or pick another status.</EmptyState>}
      </Panel></>
  );
}

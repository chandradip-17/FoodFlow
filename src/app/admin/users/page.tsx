import type { Metadata } from "next";
import { UserX } from "lucide-react";
import { UserAction } from "@/components/portal/admin-controls";
import { PageHead, Panel, Table } from "@/components/portal/parts";
import { TableFilters } from "@/components/portal/table-filters";
import { Badge, EmptyState, Pager } from "@/components/ui/bits";
import { DEMO_ACCOUNTS, ROLES, type Role } from "@/lib/demo";
import { day, plural } from "@/lib/format";
import { pageUser } from "@/server/auth/session";
import { listUsers } from "@/server/services/admin";
export const metadata: Metadata = { title: "Users" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; page?: string }> }) {
  const admin = await pageUser("admin", "/admin/users");
  const p = await searchParams;
  const role = ROLES.includes(p.role as Role) ? p.role : undefined;
  const { rows, total, page, pages } = await listUsers({ q: p.q?.trim(), role, page: Number(p.page) || 1 });
  return (
    <><PageHead title="Users" />
      <Panel title={plural(total, "account")} action={<TableFilters search="Name or email" options={{ name: "role", label: "Role", all: "Every role", values: ROLES.map((r) => [r, DEMO_ACCOUNTS[r].label]) }} />}>
        {rows.length ? <Table caption="Users" head={["Name", "Role", "Joined", { label: "Orders", right: true }, "Status", { label: "", right: true }]}>{rows.map((u) => <tr key={u.id}><td><span className="font-medium">{u.name}</span><span className="block text-sm text-muted">{u.email}</span></td><td>{DEMO_ACCOUNTS[u.role as Role].label}{u.isDemo && <Badge className="ml-2">Demo</Badge>}</td><td>{day(u.createdAt)}</td><td className="tnum text-right">{u.orders}</td><td>{u.status === "active" ? <span className="text-muted">Active</span> : <Badge tone="red">Suspended</Badge>}</td><td className="text-right"><UserAction id={u.id} name={u.name} status={u.status} self={u.id === admin.id} /></td></tr>)}</Table> : <EmptyState icon={UserX} title="Nobody matches">Try another name or role.</EmptyState>}
        <Pager page={page} pages={pages} href={(n) => `/admin/users?${new URLSearchParams({ ...(p.q && { q: p.q }), ...(role && { role }), page: String(n) })}`} />
      </Panel></>
  );
}

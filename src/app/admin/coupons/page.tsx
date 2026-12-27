import type { Metadata } from "next";
import { CouponSwitch, NewCoupon } from "@/components/portal/admin-controls";
import { PageHead, Panel, Table } from "@/components/portal/parts";
import { rupees } from "@/lib/format";
import { pageUser } from "@/server/auth/session";
import { listCoupons } from "@/server/services/admin";
export const metadata: Metadata = { title: "Coupons" };
export default async function Page() {
  await pageUser("admin", "/admin/coupons");
  const rows = await listCoupons();
  return (
    <><PageHead title="Coupons" intro="Codes are checked on the server at checkout. Turning one off takes effect at once."><NewCoupon /></PageHead>
      <Panel title="All coupons"><Table caption="Coupons" head={["Code", "Discount", { label: "Minimum", right: true }, "Limits", { label: "Used", right: true }, { label: "Active", right: true }]}>{rows.map((c) => <tr key={c.id}><td><span className="font-semibold">{c.code}</span><span className="block text-sm text-muted">{c.description}</span></td><td>{c.kind === "percent" ? `${c.value}%${c.maxDiscount ? ` up to ${rupees(c.maxDiscount)}` : ""}` : c.kind === "flat" ? rupees(c.value) : "Free delivery"}</td><td className="tnum text-right">{c.minOrder ? rupees(c.minOrder) : "None"}</td><td className="text-sm text-muted">{[c.firstOrderOnly && "First order only", c.perUserLimit && `${c.perUserLimit} per customer`, c.usageLimit && `${c.usageLimit} in total`].filter(Boolean).join(", ") || "None"}</td><td className="tnum text-right">{c.usedCount}</td><td className="text-right"><CouponSwitch id={c.id} code={c.code} active={c.isActive} /></td></tr>)}</Table></Panel></>
  );
}

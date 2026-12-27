"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { api, ApiError, messageOf } from "@/lib/api";
import { useAction } from "../shop/order-actions";
import { Button } from "../ui/button";
import { Check2, Field, Input, Select, Switch } from "../ui/form";
import { Dialog, DialogContent } from "../ui/overlay";

/** Asks once before anything that locks someone out or cancels their order. */
function Confirmed({ label, title, detail, confirm, onConfirm }: { label: string; title: string; detail: string; confirm: string; onConfirm: () => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return <><Button variant="ghost" size="sm" className="text-red" onClick={() => setOpen(true)}>{label}</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent title={title} description={detail}><div className="flex justify-end gap-2 p-5 sm:px-6"><Button variant="outline" onClick={() => setOpen(false)}>Go back</Button><Button variant="danger" loading={busy} onClick={async () => { setBusy(true); if (await onConfirm()) setOpen(false); setBusy(false); }}>{confirm}</Button></div></DialogContent></Dialog></>;
}
export function UserAction({ id, name, status, self }: { id: string; name: string; status: string; self: boolean }) {
  const { busy, run } = useAction();
  if (self) return <span className="text-sm text-muted">You</span>;
  const set = (s: string, ok: string) => run(() => api(`/admin/users/${id}`, "PATCH", { status: s }), ok);
  return status === "active" ? <Confirmed label="Suspend" title={`Suspend ${name}?`} detail="They are signed out everywhere and cannot log in until you restore them." confirm="Suspend account" onConfirm={() => set("suspended", `${name} is suspended`)} /> : <Button variant="green" size="sm" loading={busy} onClick={() => set("active", `${name} can log in again`)}>Restore</Button>;
}
export function RestaurantAction({ id, name, status }: { id: string; name: string; status: string }) {
  const { busy, run } = useAction();
  const set = (s: string, ok: string) => run(() => api(`/admin/restaurants/${id}`, "PATCH", { status: s }), ok);
  return status === "approved" ? <Confirmed label="Suspend" title={`Suspend ${name}?`} detail="Customers will no longer see it. Orders already in progress continue." confirm="Suspend restaurant" onConfirm={() => set("suspended", `${name} is suspended`)} /> : <Button variant="green" size="sm" loading={busy} onClick={() => set("approved", `${name} is live`)}>{status === "pending" ? "Approve" : "Restore"}</Button>;
}
export function CommissionCell({ id, name, bps }: { id: string; name: string; bps: number }) {
  const { run } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = async () => { if (draft && Number(draft) * 100 !== bps) await run(() => api(`/admin/restaurants/${id}`, "PATCH", { commissionBps: Math.round(Number(draft) * 100) }), `${name}: ${draft}% commission on new orders`); setDraft(null); };
  return <span className="inline-flex items-center gap-1.5"><Input className="tnum h-9 w-18 text-right" inputMode="decimal" aria-label={`Commission for ${name}, percent`} value={draft ?? String(bps / 100)} onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 5))} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setDraft(null); }} />%</span>;
}
export function AdminCancel({ id, code }: { id: string; code: string }) {
  const { run } = useAction();
  return <Confirmed label="Cancel" title={`Cancel ${code}?`} detail="The kitchen and customer are told, stock is returned and any payment is refunded." confirm="Cancel order" onConfirm={() => run(() => api(`/admin/orders/${id}`, "DELETE"), `${code} is cancelled`)} />;
}
export function CouponSwitch({ id, code, active }: { id: string; code: string; active: boolean }) {
  const { busy, run } = useAction();
  return <Switch aria-label={`${code} active`} checked={active} disabled={busy} onCheckedChange={(v) => run(() => api(`/admin/coupons/${id}`, "PATCH", { isActive: v }), v ? `${code} is on` : `${code} is off`)} />;
}
export function NewCoupon() {
  const { run } = useAction();
  const [open, setOpen] = useState(false);
  const blank = { code: "", description: "", kind: "percent", value: "10", maxDiscount: "100", minOrder: "199", perUserLimit: "1", usageLimit: "", firstOrderOnly: false };
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const money = (s: string) => (s ? Number(s) * 100 : null);
  const count = (s: string) => (s ? Number(s) : null);
  const text = (k: "code" | "description", label: string, max: number) => <Field label={label} error={errors[k]}>{(p) => <Input {...p} value={v[k]} maxLength={max} onChange={(e) => setV({ ...v, [k]: k === "code" ? e.target.value.toUpperCase() : e.target.value })} />}</Field>;
  const num = (k: "value" | "maxDiscount" | "minOrder" | "perUserLimit" | "usageLimit", label: string, hint?: string) => <Field label={label} error={errors[k]} hint={hint}>{(p) => <Input {...p} inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/\D/g, "").slice(0, 6) })} />}</Field>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErrors({});
    const value = v.kind === "percent" ? Number(v.value) : v.kind === "flat" ? Number(v.value) * 100 : 0;
    try { await api("/admin/coupons", "POST", { code: v.code, description: v.description, kind: v.kind, value, maxDiscount: v.kind === "percent" ? money(v.maxDiscount) : null, minOrder: money(v.minOrder) ?? 0, perUserLimit: count(v.perUserLimit), usageLimit: count(v.usageLimit), firstOrderOnly: v.firstOrderOnly }); setOpen(false); setV(blank); void run(async () => {}, `${v.code} is live`); }
    catch (err) { setErrors(err instanceof ApiError && Object.keys(err.fields).length ? err.fields : { form: messageOf(err) }); } finally { setBusy(false); }
  };
  return (
    <><Button onClick={() => setOpen(true)}><Plus aria-hidden />New coupon</Button>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent title="New coupon"><form noValidate onSubmit={submit} className="grid gap-4 overflow-y-auto p-5 sm:grid-cols-2 sm:p-6">
        {text("code", "Code", 20)}
        <Field label="Type">{(p) => <Select {...p} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}><option value="percent">Percentage off</option><option value="flat">Amount off</option><option value="free_delivery">Free delivery</option></Select>}</Field>
        <div className="sm:col-span-2">{text("description", "What customers read", 120)}</div>
        {v.kind !== "free_delivery" && num("value", v.kind === "percent" ? "Percent off" : "Amount off (₹)")}
        {v.kind === "percent" && num("maxDiscount", "Up to (₹)", "Empty for no cap")}
        {num("minOrder", "Minimum order (₹)")}{num("perUserLimit", "Uses per customer", "Empty for no limit")}{num("usageLimit", "Total uses", "Empty for no limit")}
        <Check2 className="sm:col-span-2" checked={v.firstOrderOnly} onCheckedChange={(c) => setV({ ...v, firstOrderOnly: c === true })} label="First order only" />
        {errors.form && <p role="alert" className="text-sm text-red sm:col-span-2">{errors.form}</p>}
        <Button type="submit" className="sm:col-span-2" loading={busy}>Create coupon</Button>
      </form></DialogContent></Dialog></>
  );
}

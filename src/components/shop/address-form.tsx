"use client";
import { useState } from "react";
import { api, ApiError, messageOf } from "@/lib/api";
import { AREA_NAMES, AREAS, type Area } from "@/lib/catalog";
import { Button } from "../ui/button";
import { Check2, Field, Input, Select } from "../ui/form";

export type SavedAddress = { id: string; label: string; line1: string; landmark: string | null; area: string; pincode: string; isDefault: boolean };
export function AddressForm({ onSaved, onCancel, defaultArea }: { onSaved: (a: SavedAddress) => void; onCancel?: () => void; defaultArea: string }) {
  const start = (defaultArea in AREAS ? defaultArea : AREA_NAMES[0]) as Area;
  const [v, setV] = useState({ label: "Home", line1: "", landmark: "", area: start, pincode: AREAS[start].pincode as string, isDefault: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErrors({});
    try { onSaved(await api<SavedAddress>("/account/addresses", "POST", v)); }
    catch (err) { setErrors(err instanceof ApiError && Object.keys(err.fields).length ? err.fields : { form: messageOf(err) }); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Name this address" error={errors.label}>{(p) => <Input {...p} value={v.label} maxLength={30} onChange={(e) => setV({ ...v, label: e.target.value })} />}</Field>
      <Field label="Area" error={errors.area}>{(p) => <Select {...p} value={v.area} onChange={(e) => { const area = e.target.value as Area; setV({ ...v, area, pincode: AREAS[area].pincode }); }}>{AREA_NAMES.map((a) => <option key={a}>{a}</option>)}</Select>}</Field>
      <Field label="Flat, building and street" error={errors.line1} className="sm:col-span-2">{(p) => <Input {...p} autoComplete="street-address" value={v.line1} maxLength={160} onChange={(e) => setV({ ...v, line1: e.target.value })} />}</Field>
      <Field label="Landmark (optional)" error={errors.landmark}>{(p) => <Input {...p} value={v.landmark} maxLength={100} onChange={(e) => setV({ ...v, landmark: e.target.value })} />}</Field>
      <Field label="PIN code" error={errors.pincode}>{(p) => <Input {...p} inputMode="numeric" autoComplete="postal-code" value={v.pincode} maxLength={6} onChange={(e) => setV({ ...v, pincode: e.target.value.replace(/\D/g, "") })} />}</Field>
      <Check2 className="sm:col-span-2" checked={v.isDefault} onCheckedChange={(c) => setV({ ...v, isDefault: c === true })} label="Use as my default address" />
      {errors.form && <p role="alert" className="text-sm text-red sm:col-span-2">{errors.form}</p>}
      <div className="flex gap-2 sm:col-span-2"><Button type="submit" loading={busy}>Save address</Button>{onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}</div>
    </form>
  );
}

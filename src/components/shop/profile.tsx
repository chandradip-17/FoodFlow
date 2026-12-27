"use client";
import { useState } from "react";
import { LogOut, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { ALLERGENS, CUISINES, DIET_PREFS, SPICE, type DietPref } from "@/lib/catalog";
import { Badge, Card } from "../ui/bits";
import { Button } from "../ui/button";
import { Chip, Field, Input, Select } from "../ui/form";
import { AddressForm, type SavedAddress } from "./address-form";
import { useAction } from "./order-actions";
import { useSignOut } from "./header";

type Profile = { fullName: string; phone: string | null; budgetPerPerson: number | null; diet: DietPref; spiceLevel: number | null; cuisines: string[]; avoidAllergens: string[] };
const flip = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
export function PreferencesForm({ profile }: { profile: Profile }) {
  const [v, setV] = useState({ ...profile, phone: profile.phone ?? "", budget: profile.budgetPerPerson ? String(profile.budgetPerPerson / 100) : "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busy, run } = useAction();
  const save = (e: React.FormEvent) => {
    e.preventDefault(); setErrors({});
    void run(async () => {
      try { await api("/account/profile", "PUT", { fullName: v.fullName, phone: v.phone, budgetPerPerson: v.budget ? Math.round(Number(v.budget) * 100) : null, diet: v.diet, spiceLevel: v.spiceLevel, cuisines: v.cuisines, avoidAllergens: v.avoidAllergens }); }
      catch (err) { if (err instanceof ApiError) setErrors(err.fields); throw err; }
    }, "Saved");
  };
  return (
    <form onSubmit={save} className="grid gap-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" error={errors.fullName}>{(p) => <Input {...p} autoComplete="name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} />}</Field>
        <Field label="Mobile number" error={errors.phone} hint="Shared with your rider during a delivery only.">{(p) => <Input {...p} type="tel" autoComplete="tel-national" inputMode="numeric" maxLength={10} value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value.replace(/\D/g, "") })} />}</Field>
        <Field label="Usual budget per person (₹)" error={errors.budgetPerPerson} hint="Leave empty if it varies.">{(p) => <Input {...p} inputMode="numeric" value={v.budget} onChange={(e) => setV({ ...v, budget: e.target.value.replace(/\D/g, "").slice(0, 5) })} />}</Field>
        <Field label="Spice">{(p) => <Select {...p} value={v.spiceLevel ?? ""} onChange={(e) => setV({ ...v, spiceLevel: e.target.value === "" ? null : Number(e.target.value) })}><option value="">No preference</option>{SPICE.map((s, i) => <option key={s} value={i}>{s}</option>)}</Select>}</Field>
      </div>
      <fieldset><legend className="mb-2 text-sm font-semibold">Diet</legend><div className="flex flex-wrap gap-2">{(Object.keys(DIET_PREFS) as DietPref[]).map((d) => <Chip key={d} active={v.diet === d} onClick={() => setV({ ...v, diet: d })}>{DIET_PREFS[d]}</Chip>)}</div></fieldset>
      <fieldset><legend className="mb-2 text-sm font-semibold">Favourite cuisines</legend><div className="flex flex-wrap gap-2">{CUISINES.map((c) => <Chip key={c} active={v.cuisines.includes(c)} onClick={() => setV({ ...v, cuisines: flip(v.cuisines, c) })}>{c}</Chip>)}</div></fieldset>
      <fieldset><legend className="mb-2 text-sm font-semibold">Allergens to avoid</legend><div className="flex flex-wrap gap-2">{ALLERGENS.map((a) => <Chip key={a} active={v.avoidAllergens.includes(a)} onClick={() => setV({ ...v, avoidAllergens: flip(v.avoidAllergens, a) })} className="capitalize">{a}</Chip>)}</div><p className="mt-2 text-sm text-muted">Restaurants declare allergens themselves. For a serious allergy, always call the kitchen.</p></fieldset>
      <Button type="submit" className="justify-self-start" loading={busy}>Save changes</Button>
    </form>
  );
}
export function AddressBook({ addresses, area }: { addresses: SavedAddress[]; area: string }) {
  const { busy, run } = useAction();
  const [adding, setAdding] = useState(false);
  return (
    <div>
      {addresses.length > 0 && <ul className="grid gap-3 sm:grid-cols-2">{addresses.map((a) => (
        <li key={a.id}><Card className="h-full p-4">
          <div className="flex items-start justify-between gap-2"><p className="font-semibold">{a.label} {a.isDefault && <Badge className="ml-1">Default</Badge>}</p><Button variant="ghost" size="icon-sm" className="-mr-1 -mt-1" aria-label={`Delete ${a.label}`} disabled={busy} onClick={() => run(() => api(`/account/addresses/${a.id}`, "DELETE"), "Address deleted")}><Trash2 aria-hidden /></Button></div>
          <p className="text-muted">{a.line1}{a.landmark && `, ${a.landmark}`}, {a.area} {a.pincode}</p>
          {!a.isDefault && <Button variant="ghost" size="sm" className="-ml-3 mt-1" disabled={busy} onClick={() => run(() => api(`/account/addresses/${a.id}`, "PATCH", {}))}>Make default</Button>}
        </Card></li>))}</ul>}
      {adding ? <Card className="mt-4 p-5"><AddressForm defaultArea={area} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); void run(async () => {}, "Address saved"); }} /></Card> : <Button variant="outline" className="mt-4" onClick={() => setAdding(true)}><Plus aria-hidden />Add address</Button>}
    </div>
  );
}

export function LogOutButton() {
  return <Button variant="outline" onClick={useSignOut("customer", "/")}><LogOut aria-hidden />Log out</Button>;
}

"use client";
import Image from "@/components/photo";
import { useState } from "react";
import { ImageUp, Pencil, Plus, Trash2, UtensilsCrossed, X } from "lucide-react";
import type { MenuItem } from "@/server/services/catalog";
import { api, ApiError, messageOf } from "@/lib/api";
import { ALLERGENS, CUISINES, DIETS, MEAL_ROLES, SPICE, TAGS, type Tag } from "@/lib/catalog";
import { plural, rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useAction } from "../shop/order-actions";
import { Badge, Card, DietMark, EmptyState } from "../ui/bits";
import { Button } from "../ui/button";
import { Check2, Chip, Field, Input, Select, Switch, Textarea } from "../ui/form";
import { Dialog, DialogContent } from "../ui/overlay";
import { PageHead } from "./parts";

type Category = { id: string; name: string };
export function MenuManager({ categories, items, cuisine }: { categories: Category[]; items: MenuItem[]; cuisine: string }) {
  const { busy, run } = useAction();
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [removing, setRemoving] = useState<MenuItem | null>(null);
  const [q, setQ] = useState("");
  const match = (i: MenuItem) => i.name.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <>
      <PageHead title="Menu" intro={`${plural(items.length, "dish", "dishes")} in ${plural(categories.length, "category", "categories")}. Changes are live as soon as you save.`}>
        <Input type="search" className="w-48" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your menu" placeholder="Search your menu" /><Button disabled={!categories.length} onClick={() => setEditing("new")}><Plus aria-hidden />Add dish</Button>
      </PageHead>
      <div className="grid gap-9">
        {categories.map((c) => {
          const list = items.filter((i) => i.categoryId === c.id && match(i));
          if (q && !list.length) return null;
          return (
            <section key={c.id}>
              <CategoryHead category={c} count={items.filter((i) => i.categoryId === c.id).length} />
              <ul className="mt-3 grid gap-3 xl:grid-cols-2">{list.map((i) => (
                <li key={i.id}><Card className="flex h-full items-center gap-4 p-3">
                  {i.image ? <Image src={i.image} alt="" width={80} height={80} className={cn("size-20 shrink-0 rounded-xl object-cover", !i.isAvailable && "grayscale")} /> : <span className="grid size-20 shrink-0 place-items-center rounded-xl bg-subtle text-muted"><UtensilsCrossed className="size-6" aria-hidden /></span>}
                  <div className="min-w-0 flex-1"><p className="flex items-start gap-2 font-semibold leading-snug"><DietMark diet={i.diet} className="mt-0.5" />{i.name}</p><p className="tnum mt-1 text-sm text-muted">{rupees(i.price)}, {i.stock} in stock{i.groups.length > 0 && `, ${plural(i.groups.length, "choice")}`}</p>{i.surplus && <Badge tone="green" className="mt-1.5">Surplus at {rupees(i.surplus.price)}</Badge>}</div>
                  <div className="flex flex-col items-end gap-2"><Switch aria-label={`${i.name} available`} checked={i.isAvailable} disabled={busy} onCheckedChange={(v) => run(() => api(`/partner/items/${i.id}`, "PATCH", { isAvailable: v }), v ? `${i.name} is back on the menu` : `${i.name} is hidden`)} /><span className="flex"><Button variant="ghost" size="icon-sm" aria-label={`Edit ${i.name}`} onClick={() => setEditing(i)}><Pencil aria-hidden /></Button><Button variant="ghost" size="icon-sm" aria-label={`Remove ${i.name}`} onClick={() => setRemoving(i)}><Trash2 aria-hidden /></Button></span></div>
                </Card></li>
              ))}</ul>
              {!list.length && <p className="mt-3 text-muted">No dishes here yet.</p>}
            </section>
          );
        })}
        {q && !items.some(match) && <EmptyState icon={UtensilsCrossed} title="No dish by that name">Try a different word.</EmptyState>}
        <AddCategory />
      </div>
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>{editing && <DialogContent title={editing === "new" ? "Add a dish" : `Edit ${editing.name}`} className="sm:w-[min(46rem,calc(100vw-2rem))]"><ItemForm key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} categories={categories} cuisine={cuisine} onDone={() => { setEditing(null); void run(async () => {}, "Menu updated"); }} /></DialogContent>}</Dialog>
      <Dialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)}><DialogContent title={`Remove ${removing?.name}?`} description="Customers will no longer see it. Past orders keep their record of it."><div className="flex justify-end gap-2 p-5 sm:px-6"><Button variant="outline" onClick={() => setRemoving(null)}>Keep it</Button><Button variant="danger" loading={busy} onClick={async () => { if (await run(() => api(`/partner/items/${removing!.id}`, "DELETE"), "Dish removed")) setRemoving(null); }}>Remove dish</Button></div></DialogContent></Dialog>
    </>
  );
}
function CategoryHead({ category, count }: { category: Category; count: number }) {
  const { busy, run } = useAction();
  const [name, setName] = useState<string | null>(null);
  if (name !== null) return <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/partner/categories/${category.id}`, "PATCH", { name }))) setName(null); }}><Input autoFocus className="w-64" aria-label="Category name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /><Button type="submit" loading={busy}>Save</Button><Button variant="ghost" onClick={() => setName(null)}>Cancel</Button></form>;
  return <div className="flex items-center gap-1"><h2 className="display text-2xl">{category.name}</h2><Button variant="ghost" size="icon-sm" className="ml-1" aria-label={`Rename ${category.name}`} onClick={() => setName(category.name)}><Pencil aria-hidden /></Button>{count === 0 && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${category.name}`} disabled={busy} onClick={() => run(() => api(`/partner/categories/${category.id}`, "DELETE"), "Category deleted")}><Trash2 aria-hidden /></Button>}</div>;
}
function AddCategory() {
  const { busy, run } = useAction();
  const [name, setName] = useState("");
  return <form className="flex flex-wrap items-end gap-2 border-t border-line pt-6" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api("/partner/categories", "POST", { name }), "Category added")) setName(""); }}><Field label="New category">{(p) => <Input {...p} className="w-64" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Chef’s specials" />}</Field><Button type="submit" variant="outline" loading={busy} disabled={name.trim().length < 2}>Add category</Button></form>;
}

type Group = { name: string; kind: "portion" | "spice" | "addon" | "prep"; minSelect: number; maxSelect: number; options: { name: string; price: string }[] };
const flip = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
const paise = (v: string) => Math.round(Number(v || 0) * 100);
function ItemForm({ item, categories, cuisine, onDone }: { item: MenuItem | null; categories: Category[]; cuisine: string; onDone: () => void }) {
  const [v, setV] = useState({
    name: item?.name ?? "", description: item?.description ?? "", price: item ? String(item.price / 100) : "", image: item?.image ?? null, categoryId: item?.categoryId ?? categories[0].id, diet: item?.diet ?? ("veg" as MenuItem["diet"]), isVegan: item?.isVegan ?? false,
    spiceLevel: item?.spiceLevel ?? 0, serves: item?.serves ?? 1, mealRole: (item?.mealRole ?? "main") as string, cuisine: item?.cuisine ?? cuisine, allergens: item?.allergens ?? [], tags: item?.tags ?? [], stock: String(item?.stock ?? 20), isAvailable: item?.isAvailable ?? true,
  });
  const [groups, setGroups] = useState<Group[]>(item?.groups.map((g) => ({ name: g.name, kind: g.kind, minSelect: g.minSelect, maxSelect: g.maxSelect, options: g.options.map((o) => ({ name: o.name, price: String(o.priceDelta / 100) })) })) ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "image" | null>(null);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const setGroup = (n: number, p: Partial<Group>) => setGroups((gs) => gs.map((g, i) => (i === n ? { ...g, ...p } : g)));
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy("image"); setErrors({});
    const form = new FormData(); form.set("file", file);
    try { set({ image: (await api<{ url: string }>("/partner/uploads", "POST", form)).url }); } catch (e) { setErrors({ image: messageOf(e) }); }
    setBusy(null);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy("save"); setErrors({});
    const data = { ...v, price: paise(v.price), stock: Number(v.stock || 0), groups: groups.map((g) => ({ ...g, maxSelect: Math.min(g.maxSelect, Math.max(1, g.options.length)), options: g.options.map((o) => ({ name: o.name, priceDelta: paise(o.price) })) })) };
    try { await api(item ? `/partner/items/${item.id}` : "/partner/items", item ? "PUT" : "POST", data); onDone(); }
    catch (err) { setErrors(err instanceof ApiError && Object.keys(err.fields).length ? { ...err.fields, form: Object.values(err.fields)[0] } : { form: messageOf(err) }); setBusy(null); }
  };
  const money = (s: string) => s.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 8);
  return (
    <form onSubmit={save} noValidate className="flex min-h-0 flex-col">
      <div className="grid min-h-0 gap-5 overflow-y-auto p-5 sm:grid-cols-2 sm:p-6">
        <div className="flex items-center gap-4 sm:col-span-2">
          {v.image ? <Image src={v.image} alt="Current photo" width={96} height={96} className="size-24 rounded-2xl object-cover" /> : <span className="grid size-24 place-items-center rounded-2xl bg-subtle text-muted"><ImageUp aria-hidden /></span>}
          <div><label className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 font-semibold transition-colors hover:bg-subtle has-focus-visible:outline-2 has-focus-visible:outline-brand-ink">{busy === "image" ? "Uploading" : v.image ? "Change photo" : "Upload photo"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={Boolean(busy)} onChange={(e) => upload(e.target.files?.[0])} /></label><p className={cn("mt-1.5 text-sm", errors.image ? "text-red" : "text-muted")}>{errors.image ?? "JPG, PNG or WebP, up to 4 MB."}</p></div>
        </div>
        <Field label="Name" error={errors.name}>{(p) => <Input {...p} value={v.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} />}</Field>
        <Field label="Category" error={errors.categoryId}>{(p) => <Select {...p} value={v.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <Field label="Description" error={errors.description} className="sm:col-span-2">{(p) => <Textarea {...p} value={v.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} />}</Field>
        <Field label="Price (₹)" error={errors.price}>{(p) => <Input {...p} inputMode="decimal" value={v.price} onChange={(e) => set({ price: money(e.target.value) })} />}</Field>
        <Field label="Portions in stock" error={errors.stock}>{(p) => <Input {...p} inputMode="numeric" value={v.stock} onChange={(e) => set({ stock: e.target.value.replace(/\D/g, "").slice(0, 5) })} />}</Field>
        <Field label="Diet">{(p) => <Select {...p} value={v.diet} onChange={(e) => set({ diet: e.target.value as MenuItem["diet"], ...(e.target.value !== "veg" && { isVegan: false }) })}>{Object.entries(DIETS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
        <Field label="Part of the meal" hint="Helps the meal builder pair dishes.">{(p) => <Select {...p} value={v.mealRole} onChange={(e) => set({ mealRole: e.target.value })}>{Object.entries(MEAL_ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
        <Field label="Cuisine">{(p) => <Select {...p} value={v.cuisine} onChange={(e) => set({ cuisine: e.target.value })}>{CUISINES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Spice">{(p) => <Select {...p} value={v.spiceLevel} onChange={(e) => set({ spiceLevel: Number(e.target.value) })}>{SPICE.map((s, i) => <option key={s} value={i}>{s}</option>)}</Select>}</Field><Field label="Serves">{(p) => <Select {...p} value={v.serves} onChange={(e) => set({ serves: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</Select>}</Field></div>
        {v.diet === "veg" && <Check2 className="sm:col-span-2" checked={v.isVegan} onCheckedChange={(c) => set({ isVegan: c === true })} label="Vegan" detail="No dairy, honey or other animal products." />}
        <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-semibold">Allergens it contains</legend><div className="flex flex-wrap gap-2">{ALLERGENS.map((a) => <Chip key={a} className="capitalize" active={v.allergens.includes(a)} onClick={() => set({ allergens: flip(v.allergens, a) })}>{a}</Chip>)}</div></fieldset>
        <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-semibold">Labels</legend><div className="flex flex-wrap gap-2">{(Object.keys(TAGS) as Tag[]).map((t) => <Chip key={t} active={v.tags.includes(t)} onClick={() => set({ tags: flip(v.tags, t) })}>{TAGS[t]}</Chip>)}</div></fieldset>
        <section className="grid gap-3 sm:col-span-2">
          <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Customer choices</h3><Button variant="outline" size="sm" disabled={groups.length >= 6} onClick={() => setGroups([...groups, { name: "Add-ons", kind: "addon", minSelect: 0, maxSelect: 3, options: [{ name: "", price: "0" }] }])}><Plus aria-hidden />Add choice</Button></div>
          {groups.map((g, n) => (
            <fieldset key={n} className="grid gap-3 rounded-2xl bg-subtle p-4"><legend className="sr-only">Choice {n + 1}</legend>
              <div className="flex flex-wrap gap-2"><Input className="min-w-32 flex-1" aria-label="Choice name" value={g.name} maxLength={40} onChange={(e) => setGroup(n, { name: e.target.value })} /><Select aria-label="Type" className="w-32" value={g.kind} onChange={(e) => setGroup(n, { kind: e.target.value as Group["kind"] })}><option value="portion">Portion</option><option value="spice">Spice</option><option value="addon">Add-on</option><option value="prep">Preparation</option></Select>
                <Select aria-label="How many" className="w-44" value={`${g.minSelect ? 1 : 0}-${g.maxSelect === 1 ? 1 : 3}`} onChange={(e) => { const [min, max] = e.target.value.split("-").map(Number); setGroup(n, { minSelect: min, maxSelect: max }); }}><option value="1-1">Must pick one</option><option value="0-1">May pick one</option><option value="0-3">May pick up to 3</option></Select>
                <Button variant="ghost" size="icon" aria-label={`Remove ${g.name}`} onClick={() => setGroups(groups.filter((_, i) => i !== n))}><Trash2 aria-hidden /></Button></div>
              {g.options.map((o, k) => <div key={k} className="flex gap-2"><Input aria-label="Option" placeholder="Option" value={o.name} maxLength={40} onChange={(e) => setGroup(n, { options: g.options.map((x, i) => (i === k ? { ...x, name: e.target.value } : x)) })} /><span className="relative w-32 shrink-0"><span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">+₹</span><Input aria-label="Extra price in rupees" className="pl-9" inputMode="decimal" value={o.price} onChange={(e) => setGroup(n, { options: g.options.map((x, i) => (i === k ? { ...x, price: money(e.target.value) } : x)) })} /></span><Button variant="ghost" size="icon" aria-label={`Remove option ${o.name}`} disabled={g.options.length === 1} onClick={() => setGroup(n, { options: g.options.filter((_, i) => i !== k) })}><X aria-hidden /></Button></div>)}
              <Button variant="ghost" size="sm" className="justify-self-start" disabled={g.options.length >= 12} onClick={() => setGroup(n, { options: [...g.options, { name: "", price: "0" }] })}><Plus aria-hidden />Add option</Button>
            </fieldset>
          ))}
        </section>
      </div>
      <div className="flex items-center justify-end gap-3 border-t border-line p-4">{errors.form && <p role="alert" className="mr-auto text-sm text-red">{errors.form}</p>}<Button type="submit" loading={busy === "save"} disabled={busy === "image"}>{item ? "Save changes" : "Add to menu"}</Button></div>
    </form>
  );
}

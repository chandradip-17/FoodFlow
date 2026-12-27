"use client";
import { useState } from "react";
import { Leaf } from "lucide-react";
import type { MenuItem } from "@/server/services/catalog";
import { api, ApiError, messageOf } from "@/lib/api";
import { rupees, time } from "@/lib/format";
import { useAction } from "../shop/order-actions";
import { Badge } from "../ui/bits";
import { Button } from "../ui/button";
import { Field, Input } from "../ui/form";
import { Dialog, DialogContent } from "../ui/overlay";
import { PageHead, Panel, Table } from "./parts";

type Item = Pick<MenuItem, "id" | "name" | "price" | "stock" | "lowStockAt" | "surplus" | "serves">;
export function StockManager({ items }: { items: Item[] }) {
  const { busy, run } = useAction();
  const [offer, setOffer] = useState<Item | null>(null);
  const [q, setQ] = useState("");
  const offers = items.filter((i) => i.surplus);
  const rank = (i: Item) => (i.stock <= 0 ? 0 : i.stock <= i.lowStockAt ? 1 : 2);
  const list = items.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return (
    <>
      <PageHead title="Stock" intro="Stock drops by itself with every order and comes back when one is cancelled. A dish at zero cannot be ordered." />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Portions" action={<Input type="search" className="w-48" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search dishes" placeholder="Search dishes" />}>
          <Table caption="Stock by dish" head={["Dish", "Status", "In stock", "Warn me at", { label: "Surplus", right: true }]}>
            {list.map((i) => <tr key={i.id}><td className="max-w-56 truncate font-medium">{i.name}</td><td>{i.stock <= 0 ? <Badge tone="red">Sold out</Badge> : i.stock <= i.lowStockAt ? <Badge tone="amber">Running low</Badge> : <span className="text-muted">Fine</span>}</td><td><NumberCell label={`Stock of ${i.name}`} value={i.stock} onSave={(stock) => run(() => api(`/partner/items/${i.id}`, "PATCH", { stock }), `${i.name}: ${stock} in stock`)} /></td><td><NumberCell label={`Low stock warning for ${i.name}`} value={i.lowStockAt} onSave={(lowStockAt) => run(() => api(`/partner/items/${i.id}`, "PATCH", { lowStockAt }))} /></td><td className="text-right">{i.surplus ? <span className="tnum text-green-ink">{i.surplus.left} at {rupees(i.surplus.price)}</span> : <Button variant="green" size="sm" onClick={() => setOffer(i)}><Leaf aria-hidden />Offer</Button>}</td></tr>)}
          </Table>
        </Panel>
        <Panel title="Surplus tonight" note="Portions you would otherwise throw away. Offers end at midnight.">
          {offers.length ? <ul className="divide-y divide-line">{offers.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="font-medium">{i.name}</p><p className="tnum text-sm text-muted">{i.surplus!.left} left at {rupees(i.surplus!.price)}, was {rupees(i.price)}, until {time(i.surplus!.endsAt)}</p></div><Button variant="outline" size="sm" disabled={busy} onClick={() => run(() => api(`/partner/surplus/${i.surplus!.id}`, "DELETE"), "Offer ended")}>End</Button></li>)}</ul> : <p className="text-muted">No offers yet. Pick a dish and press Offer.</p>}
        </Panel>
      </div>
      <Dialog open={Boolean(offer)} onOpenChange={(o) => !o && setOffer(null)}>{offer && <DialogContent title="Offer surplus portions" description={`${offer.name}, normally ${rupees(offer.price)}`}><OfferForm item={offer} onDone={() => { setOffer(null); void run(async () => {}, "Surplus offer is live"); }} /></DialogContent>}</Dialog>
    </>
  );
}
/** Saves on Enter or when you leave the field, and only if it changed. */
function NumberCell({ label, value, onSave }: { label: string; value: number; onSave: (n: number) => Promise<boolean> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = async () => { if (draft === null) return; const n = Number(draft); if (draft !== "" && n !== value) await onSave(n); setDraft(null); };
  return <Input className="tnum h-9 w-20 text-right" inputMode="numeric" aria-label={label} value={draft ?? String(value)} onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 4))} onFocus={(e) => e.target.select()} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setDraft(null); }} />;
}
function OfferForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const [v, setV] = useState({ price: String(Math.round((item.price * 0.6) / 100)), quantity: "5", grams: String(350 * item.serves) });
  const [error, setError] = useState<{ form?: string; fields: Record<string, string> }>({ fields: {} });
  const [busy, setBusy] = useState(false);
  const num = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value.replace(/\D/g, "").slice(0, 5) });
  return (
    <form noValidate className="grid gap-4 p-5 sm:p-6" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError({ fields: {} });
      try { await api("/partner/surplus", "POST", { menuItemId: item.id, price: Number(v.price) * 100, quantity: Number(v.quantity), portionGrams: Number(v.grams) }); onDone(); } catch (err) { setError({ form: messageOf(err), fields: err instanceof ApiError ? err.fields : {} }); setBusy(false); }
    }}>
      <div className="grid grid-cols-2 gap-3"><Field label="Surplus price (₹)" error={error.fields.price}>{(p) => <Input {...p} inputMode="numeric" value={v.price} onChange={num("price")} />}</Field><Field label="Portions" error={error.fields.quantity}>{(p) => <Input {...p} inputMode="numeric" value={v.quantity} onChange={num("quantity")} />}</Field></div>
      <Field label="Weight of one portion (grams)" error={error.fields.portionGrams} hint="Your own figure. We multiply it by portions sold to estimate food saved.">{(p) => <Input {...p} inputMode="numeric" value={v.grams} onChange={num("grams")} />}</Field>
      {error.form && <p role="alert" className="text-sm text-red">{error.form}</p>}
      <Button type="submit" loading={busy}>Start offer</Button>
    </form>
  );
}

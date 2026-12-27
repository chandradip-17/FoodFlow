"use client";
import Image from "@/components/photo";
import { useState } from "react";
import { Leaf } from "lucide-react";
import { SPICE, TAGS, type Tag } from "@/lib/catalog";
import { rupees, time } from "@/lib/format";
import type { MenuGroup } from "@/server/services/catalog";
import { Badge, DietMark } from "../ui/bits";
import { Button } from "../ui/button";
import { Textarea } from "../ui/form";
import { Dialog, DialogContent } from "../ui/overlay";
import { Stepper } from "../ui/stepper";
import { cn } from "@/lib/cn";
import { useShop, type SheetItem } from "./provider";

export function ItemDialog({ sheet, onClose }: { sheet: { item: SheetItem; surplus: boolean } | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(sheet)} onOpenChange={(o) => !o && onClose()}>
      {sheet && <DialogContent title={sheet.item.name} hideHeader><Body key={sheet.item.id} {...sheet} onClose={onClose} /></DialogContent>}
    </Dialog>
  );
}
const initialChoice = (groups: MenuGroup[]) => new Set(groups.flatMap((g) => (g.minSelect ? g.options.filter((o) => o.isDefault).slice(0, g.maxSelect).map((o) => o.id) : [])));

function Body({ item, surplus, onClose }: { item: SheetItem; surplus: boolean; onClose: () => void }) {
  const { add, busy } = useShop();
  const [chosen, setChosen] = useState(() => initialChoice(item.groups));
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const offer = surplus ? item.surplus : null;
  const max = Math.min(20, offer ? offer.left : item.stock);
  const extras = item.groups.flatMap((g) => g.options).filter((o) => chosen.has(o.id)).reduce((a, o) => a + o.priceDelta, 0);
  const unit = (offer?.price ?? item.price) + extras;
  const missing = item.groups.find((g) => g.options.filter((o) => chosen.has(o.id)).length < g.minSelect);
  const out = max <= 0 || !item.isAvailable;

  const pick = (g: MenuGroup, id: string) => setChosen((prev) => {
    const next = new Set(prev);
    const inGroup = g.options.filter((o) => next.has(o.id));
    if (next.has(id)) { if (g.maxSelect > 1 || !g.minSelect) next.delete(id); }
    else { if (g.maxSelect === 1) inGroup.forEach((o) => next.delete(o.id)); else if (inGroup.length >= g.maxSelect) return prev; next.add(id); }
    return next;
  });
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {item.image && <div className="relative aspect-[16/9] bg-subtle"><Image src={item.image} alt="" fill sizes="(min-width: 640px) 512px, 100vw" className="object-cover" /></div>}
        <div className="grid gap-5 p-5 sm:p-6">
          <div>
            <div className="flex items-start gap-2.5"><DietMark diet={item.diet} className="mt-1.5" /><h2 className="display text-2xl">{item.name}</h2></div>
            {item.restaurantName && <p className="mt-0.5 text-sm text-muted">{item.restaurantName}</p>}
            <p className="mt-2 text-muted">{item.description}</p>
            <p className="tnum mt-3 flex items-center gap-2 text-lg font-semibold">{rupees(offer?.price ?? item.price)}{offer && <s className="text-base font-normal text-muted">{rupees(item.price)}</s>}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {offer && <Badge tone="green"><Leaf aria-hidden />{offer.left} surplus left until {time(offer.endsAt)}</Badge>}
              <Badge>Serves {item.serves}</Badge>
              {item.spiceLevel > 0 && <Badge>{SPICE[item.spiceLevel]} spice</Badge>}
              {item.isVegan && <Badge>Vegan</Badge>}
              {item.tags.map((t) => <Badge key={t}>{TAGS[t as Tag] ?? t}</Badge>)}
            </div>
            <p className="mt-3 text-sm text-muted">{item.allergens.length ? <>Contains <strong className="font-semibold text-ink">{item.allergens.join(", ")}</strong>.</> : "No common allergens listed."} Declared by the restaurant. For a serious allergy, call the kitchen first.</p>
          </div>
          {item.groups.map((g) => {
            const single = g.maxSelect === 1;
            return (
              <fieldset key={g.id} className="grid gap-2">
                <legend className="mb-2 flex w-full items-baseline justify-between"><span className="font-semibold">{g.name}</span><span className="text-sm text-muted">{g.minSelect ? "Required" : single ? "Optional" : `Up to ${g.maxSelect}`}</span></legend>
                {g.options.map((o) => (
                  <label key={o.id} className={cn("flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink", chosen.has(o.id) ? "border-brand bg-brand-soft" : "border-line hover:border-muted")}>
                    <span className="flex items-center gap-3"><input type={single && g.minSelect ? "radio" : "checkbox"} name={g.id} checked={chosen.has(o.id)} onChange={() => pick(g, o.id)} className="size-4 accent-brand" />{o.name}</span>
                    <span className="tnum text-sm text-muted">{o.priceDelta ? `+${rupees(o.priceDelta)}` : "Included"}</span>
                  </label>
                ))}
              </fieldset>
            );
          })}
          <label className="grid gap-1.5 text-sm font-semibold">Special instructions<Textarea className="font-normal" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="For example: no coriander" /></label>
        </div>
      </div>
      <div className="flex items-center gap-3 border-t border-line p-4">
        <Stepper value={quantity} onChange={setQuantity} min={1} max={Math.max(1, max)} label={item.name} className="h-11" />
        <Button className="flex-1" loading={busy} disabled={out || Boolean(missing)} onClick={async () => {
          const ok = await add([{ menuItemId: item.id, quantity, optionIds: [...chosen], instructions: note.trim() || null, surplusOfferId: offer?.id ?? null }], { source: offer ? "surplus" : "menu", label: item.name });
          if (ok) onClose();
        }}>{out ? "Sold out" : missing ? `Choose ${missing.name.toLowerCase()}` : <>Add <span className="tnum">{rupees(unit * quantity)}</span></>}</Button>
      </div>
    </>
  );
}

"use client";
import Image from "@/components/photo";
import Link from "next/link";
import { motion } from "framer-motion";
import { Heart, Leaf, Plus } from "lucide-react";
import type { DishCard as Dish } from "@/server/services/catalog";
import { rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { DietMark } from "../ui/bits";
import { Button } from "../ui/button";
import { Stepper } from "../ui/stepper";
import { useShop, type SheetItem } from "./provider";

export function FavoriteButton({ kind, id, name, className }: { kind: "restaurantId" | "menuItemId"; id: string; name: string; className?: string }) {
  const { favorites, toggleFavorite } = useShop();
  const on = favorites.includes(id);
  return (
    <button type="button" aria-pressed={on} aria-label={`Save ${name} to favourites`} onClick={() => toggleFavorite(kind, id, name)} className={cn("grid size-10 place-items-center rounded-full bg-surface text-ink shadow-soft transition-transform active:scale-90", className)}>
      <motion.span key={String(on)} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}><Heart className={cn("size-5", on && "fill-brand text-brand")} aria-hidden /></motion.span>
    </button>
  );
}

export function AddButton({ item, surplus, closed, className }: { item: SheetItem; surplus?: boolean; closed?: boolean; className?: string }) {
  const { cart, add, setQuantity, openItem, busy } = useShop();
  const offerId = surplus ? item.surplus?.id ?? null : null;
  const lines = cart.lines.filter((l) => l.menuItemId === item.id && l.surplusOfferId === offerId);
  const left = surplus ? item.surplus?.left ?? 0 : item.stock;
  if (closed || !item.isAvailable || left <= 0) return <span className={cn("relative inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-muted", className)}>{closed ? "Closed" : "Sold out"}</span>;
  if (lines.length === 1 && !item.groups.length) return <Stepper value={lines[0].quantity} onChange={(n) => setQuantity(lines[0].id, n)} busy={busy} max={Math.min(20, left)} label={item.name} className={className} />;
  const inCart = lines.reduce((a, l) => a + l.quantity, 0);
  return (
    <Button size="sm" variant="soft" className={cn("relative h-10", className)} disabled={busy} aria-label={`Add ${item.name}`} onClick={() => (item.groups.length ? openItem(item, surplus) : add([{ menuItemId: item.id, quantity: 1, surplusOfferId: offerId }], { source: surplus ? "surplus" : "menu", label: item.name }))}>
      <Plus aria-hidden />Add{inCart > 0 && <span className="tnum">({inCart})</span>}
    </Button>
  );
}

export function DishCard({ dish, reasons, surplus, priority, className }: { dish: Dish; reasons?: string[]; surplus?: boolean; priority?: boolean; className?: string }) {
  const { openItem } = useShop();
  const offer = surplus ? dish.surplus : null;
  return (
    <article className={cn("group flex min-w-0 flex-col", className)}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-subtle">
        {dish.image && <Image src={dish.image} alt="" fill preload={priority} sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 70vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />}
        <button type="button" onClick={() => openItem(dish, surplus)} className="absolute inset-0 rounded-card -outline-offset-4" aria-label={`${dish.name}, details`} />
        <FavoriteButton kind="menuItemId" id={dish.id} name={dish.name} className="absolute right-2.5 top-2.5" />
        {offer && <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-green-soft px-3 py-1 text-sm font-semibold text-green-ink"><Leaf className="size-4" aria-hidden />{offer.left} left tonight</span>}
      </div>
      <div className="flex flex-1 flex-col pt-3">
        <h3 className="flex items-start gap-2 font-semibold leading-snug"><DietMark diet={dish.diet} className="mt-0.5" />{dish.name}</h3>
        <Link href={`/restaurants/${dish.restaurantSlug}`} className="w-fit text-sm text-muted underline-offset-4 hover:underline">{dish.restaurantName}</Link>
        {reasons && reasons.length > 0 && <p className="mt-1.5 text-sm text-brand-ink">{reasons[0]}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          <p className="tnum font-semibold">{rupees(offer?.price ?? dish.price)}{offer && <s className="ml-1.5 text-sm font-normal text-muted">{rupees(dish.price)}</s>}</p>
          <AddButton item={dish} surplus={surplus} closed={!dish.restaurantOpen} />
        </div>
      </div>
    </article>
  );
}

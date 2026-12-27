"use client";
import Image from "@/components/photo";
import { useEffect, useMemo, useRef, useState } from "react";
import { Leaf, Search, SearchX } from "lucide-react";
import type { MenuItem } from "@/server/services/catalog";
import { TAGS, type Tag } from "@/lib/catalog";
import { rupees, time } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Badge, DietMark } from "../ui/bits";
import { Button } from "../ui/button";
import { Chip } from "../ui/form";
import { AddButton, FavoriteButton } from "./dish-card";
import { useShop } from "./provider";

type Category = { id: string; name: string; items: MenuItem[] };
export function MenuBrowser({ categories, restaurantName, closed, initialQuery }: { categories: Category[]; restaurantName: string; closed: boolean; initialQuery: string }) {
  const [q, setQ] = useState(initialQuery);
  const [veg, setVeg] = useState(false);
  const [active, setActive] = useState(categories[0]?.id);
  const nav = useRef<HTMLDivElement>(null);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const keep = (i: MenuItem) => (!veg || i.diet === "veg") && words.every((w) => `${i.name} ${i.description}`.toLowerCase().includes(w));
    const surplus = categories.flatMap((c) => c.items).filter((i) => i.surplus && i.isAvailable && keep(i));
    return [...(surplus.length ? [{ id: "surplus", name: "Surplus tonight", items: surplus }] : []), ...categories.map((c) => ({ ...c, items: c.items.filter(keep) })).filter((c) => c.items.length)];
  }, [categories, q, veg]);

  useEffect(() => {
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id.slice(4))), { rootMargin: "-150px 0px -65% 0px" });
    shown.forEach((c) => { const el = document.getElementById(`cat-${c.id}`); if (el) seen.observe(el); });
    return () => seen.disconnect();
  }, [shown]);
  useEffect(() => {
    const row = nav.current, chip = row?.querySelector<HTMLElement>(`[data-cat="${active}"]`);
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  return (
    <div>
      <div className="sticky top-16 z-20 -mx-4 border-b border-line bg-bg px-4 py-3 md:mx-0 md:px-0">
        <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
          <div className="relative min-w-0 flex-1 md:order-2 md:max-w-64"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} type="search" aria-label={`Search the ${restaurantName} menu`} placeholder="Search this menu" className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-3 placeholder:text-muted" /></div>
          <Chip active={veg} onClick={() => setVeg(!veg)} className="md:order-3"><DietMark diet="veg" />Veg only</Chip>
          <nav ref={nav} aria-label="Menu categories" className="scroller relative w-full gap-1.5 md:order-1 md:w-auto md:flex-1">
            {shown.map((c) => <a key={c.id} data-cat={c.id} href={`#cat-${c.id}`} aria-current={active === c.id ? "true" : undefined} className={cn("flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[0.95rem] font-medium transition-colors", active === c.id ? "bg-ink text-bg" : "hover:bg-subtle")}>{c.id === "surplus" && <Leaf className="size-4" aria-hidden />}{c.name}</a>)}
          </nav>
        </div>
      </div>
      {shown.length === 0 && <div className="grid justify-items-center gap-3 py-16 text-center text-muted"><SearchX className="size-8" aria-hidden /><p>Nothing on this menu matches{q ? ` “${q}”` : ""}.</p><Button variant="outline" size="sm" onClick={() => { setQ(""); setVeg(false); }}>Show the full menu</Button></div>}
      {shown.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} aria-label={c.name} className="pt-9">
          <h2 className="display text-2xl">{c.name}</h2>
          {c.id === "surplus" && <p className="mt-1 text-sm text-muted">Fresh portions left from today’s cooking. Same kitchen, lower price, while they last.</p>}
          <ul className="mt-2 grid gap-x-10 lg:grid-cols-2">{c.items.map((i) => <Item key={i.id} item={{ ...i, restaurantName }} surplus={c.id === "surplus"} closed={closed} />)}</ul>
        </section>
      ))}
    </div>
  );
}

function Item({ item, surplus, closed }: { item: MenuItem & { restaurantName: string }; surplus: boolean; closed: boolean }) {
  const { openItem } = useShop();
  const offer = surplus ? item.surplus : null;
  const out = !item.isAvailable || (offer ? offer.left : item.stock) <= 0;
  return (
    <li className="flex gap-4 border-b border-line py-5">
      <div className="min-w-0 flex-1">
        <h3 className="flex items-start gap-2 text-lg font-semibold leading-snug"><DietMark diet={item.diet} className="mt-1" /><button type="button" onClick={() => openItem(item, surplus)} className="rounded text-left underline-offset-4 hover:underline">{item.name}</button></h3>
        <p className="tnum mt-1 font-medium">{rupees(offer?.price ?? item.price)}{offer && <s className="ml-2 font-normal text-muted">{rupees(item.price)}</s>}</p>
        <p className="mt-1.5 line-clamp-2 text-[0.95rem] text-muted">{item.description}</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {offer && <Badge tone="green">{offer.left} left until {time(offer.endsAt)}</Badge>}
          {!out && !offer && item.stock <= item.lowStockAt && <Badge tone="amber">Only {item.stock} left</Badge>}
          {item.isVegan && <Badge>Vegan</Badge>}
          {item.tags.slice(0, 2).map((t) => <Badge key={t}>{TAGS[t as Tag] ?? t}</Badge>)}
        </div>
      </div>
      <div className="flex w-32 shrink-0 flex-col items-center sm:w-36">
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-subtle">{item.image && <Image src={item.image} alt="" fill sizes="144px" className={cn("object-cover", out && "grayscale")} />}<FavoriteButton kind="menuItemId" id={item.id} name={item.name} className="absolute right-1.5 top-1.5 size-9" /></div>
        <AddButton item={item} surplus={surplus} closed={closed} className="-mt-5 bg-surface shadow-soft" />
      </div>
    </li>
  );
}

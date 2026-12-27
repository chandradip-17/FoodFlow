"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Leaf, X } from "lucide-react";
import { CATEGORIES } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { Button } from "../ui/button";
import { Chip, Select } from "../ui/form";

/** Filters live in the URL, so results can be shared, bookmarked and rendered on the server. */
export function useQuery() {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  const [pending, start] = useTransition();
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    start(() => router.replace(`${path}?${next}`, { scroll: false }));
  };
  return { params, set, pending };
}
export function Filters({ showCategories = true }: { showCategories?: boolean }) {
  const { params, set, pending } = useQuery();
  const get = (k: string) => params.get(k) ?? "";
  const toggle = (k: string, v: string) => set({ [k]: get(k) === v ? null : v });
  const used = ["category", "diet", "price", "rating", "maxMinutes", "surplus", "free"].filter((k) => params.has(k)).length;
  return (
    <div className={cn("grid gap-3 transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      {showCategories && <div className="scroller -mx-4 gap-2 px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Cuisine">{CATEGORIES.map((c) => <Chip key={c.slug} active={get("category") === c.slug} onClick={() => toggle("category", c.slug)}>{c.label}</Chip>)}</div>}
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Diet" className="w-40" value={get("diet")} onChange={(e) => set({ diet: e.target.value })}><option value="">Any diet</option><option value="veg">Pure veg</option><option value="non_veg">Has non-veg</option><option value="vegan">Has vegan</option></Select>
        <Select aria-label="Price" className="w-36" value={get("price")} onChange={(e) => set({ price: e.target.value })}><option value="">Any price</option><option value="1">₹ Low</option><option value="2">₹₹ Medium</option><option value="3">₹₹₹ High</option></Select>
        <Select aria-label="Rating" className="w-36" value={get("rating")} onChange={(e) => set({ rating: e.target.value })}><option value="">Any rating</option><option value="4">4.0 and up</option><option value="4.5">4.5 and up</option></Select>
        <Select aria-label="Delivery time" className="w-40" value={get("maxMinutes")} onChange={(e) => set({ maxMinutes: e.target.value })}><option value="">Any time</option><option value="30">Within 30 min</option><option value="45">Within 45 min</option></Select>
        <Chip active={get("surplus") === "1"} onClick={() => toggle("surplus", "1")}><Leaf aria-hidden />Surplus deals</Chip>
        <Chip active={get("free") === "1"} onClick={() => toggle("free", "1")}>Free delivery option</Chip>
        {used > 0 && <Button variant="ghost" size="sm" onClick={() => set({ category: null, diet: null, price: null, rating: null, maxMinutes: null, surplus: null, free: null })}><X aria-hidden />Clear {used}</Button>}
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">Sort<Select className="w-44 text-ink" value={get("sort") || "popular"} onChange={(e) => set({ sort: e.target.value })}><option value="popular">Most popular</option><option value="rating">Highest rated</option><option value="time">Fastest</option><option value="price">Lowest price</option></Select></label>
      </div>
    </div>
  );
}

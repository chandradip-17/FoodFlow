import type { Metadata } from "next";
import Image from "@/components/photo";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Bike, Clock, Leaf, MapPin, Star } from "lucide-react";
import { FavoriteButton } from "@/components/shop/dish-card";
import { MenuBrowser } from "@/components/shop/menu-browser";
import { Badge, Rating } from "@/components/ui/bits";
import { AppError } from "@/server/errors";
import { getRestaurantPage } from "@/server/services/catalog";
import { getLocation } from "@/server/services/location";
import { day, rupees } from "@/lib/format";

const load = cache(async (id: string) => {
  try { return await getRestaurantPage(id, await getLocation()); } catch (e) { if (e instanceof AppError && e.status === 404) notFound(); throw e; }
});
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { restaurant: r } = await load((await params).id);
  return { title: r.name, description: r.description };
}
export default async function RestaurantPage({ params, searchParams }: Props) {
  const { restaurant: r, categories, reviews } = await load((await params).id);
  const { q = "" } = await searchParams;
  return (
    <div className="wrap pt-4 md:pt-6">
      <div className="relative aspect-[5/4] overflow-hidden rounded-[1.75rem] bg-subtle sm:aspect-[5/2] lg:aspect-[7/2]"><Image src={r.coverImage} alt="" fill preload sizes="(min-width: 1248px) 1184px, 100vw" className="object-cover" /><FavoriteButton kind="restaurantId" id={r.id} name={r.name} className="absolute right-4 top-4" /></div>
      <div className="grid gap-6 py-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="min-w-0">
          <h1 className="display text-4xl md:text-5xl">{r.name}</h1>
          <p className="mt-2 max-w-2xl text-lg text-muted">{r.description}</p>
          <p className="mt-2 flex items-center gap-1.5 text-muted"><MapPin className="size-4 shrink-0" aria-hidden />{r.addressLine}, {r.area}</p>
          <div className="mt-3 flex flex-wrap gap-2">{r.cuisines.map((c) => <Badge key={c}>{c}</Badge>)}{r.isPureVeg && <Badge tone="green">Pure vegetarian</Badge>}{r.sustainablePackaging && <Badge tone="green"><Leaf aria-hidden />Sustainable packaging</Badge>}</div>
        </div>
        <dl className="tnum flex flex-wrap gap-x-8 gap-y-3">
          {[[Star, "Rating", <a key="r" href="#reviews" className="underline-offset-4 hover:underline">{r.ratingCount ? `${r.ratingAvg.toFixed(1)} (${r.ratingCount})` : "New"}</a>], [Clock, "Delivery", `${r.etaMinutes} min`], [Bike, "Fee", r.fee ? rupees(r.fee) : "Free"]].map(([Icon, k, v]) => { const I = Icon as typeof Star; return <div key={k as string}><dt className="flex items-center gap-1.5 text-sm text-muted"><I className="size-4" aria-hidden />{k as string}</dt><dd className="mt-0.5 text-lg font-semibold">{v as React.ReactNode}</dd></div>; })}
        </dl>
      </div>
      <div className="mb-3 grid gap-2 empty:hidden">
        {!r.isOpen && <p role="status" className="rounded-2xl bg-amber-soft px-5 py-3 font-medium text-amber-ink">{r.name} is closed right now. You can look around, but not order.</p>}
        {r.isOpen && !r.deliverable && <p role="status" className="rounded-2xl bg-amber-soft px-5 py-3 font-medium text-amber-ink">{r.name} is {r.km} km away, which is outside its delivery range.</p>}
        {r.isOpen && r.deliverable && <p className="text-sm text-muted">Minimum order {rupees(r.minOrder)}.{r.freeDeliveryAbove ? ` Free delivery on orders over ${rupees(r.freeDeliveryAbove)}.` : ""}</p>}
      </div>
      <MenuBrowser categories={categories} restaurantName={r.name} closed={!r.isOpen} initialQuery={q.slice(0, 60)} />
      <section id="reviews" className="pt-16">
        <h2 className="display text-3xl">What people say</h2>
        {reviews.length ? (
          <ul className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{reviews.map((x) => <li key={x.id}><Rating value={x.rating} /><p className="mt-1.5">{x.comment}</p><p className="mt-1.5 text-sm text-muted">{x.name}, {day(x.createdAt)}</p></li>)}</ul>
        ) : <p className="mt-3 text-muted">No reviews yet. Order here and be the first.</p>}
      </section>
    </div>
  );
}

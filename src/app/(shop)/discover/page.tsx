import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import { Filters } from "@/components/shop/filters";
import { SearchBox } from "@/components/shop/header";
import { RestaurantCard } from "@/components/shop/restaurant-card";
import { EmptyState, Pager } from "@/components/ui/bits";
import { parseFilters } from "@/lib/filters";
import { plural } from "@/lib/format";
import { listRestaurants } from "@/server/services/catalog";
import { getLocation } from "@/server/services/location";

export const metadata: Metadata = { title: "Discover restaurants" };
export default async function Discover({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const params = await searchParams;
  const place = await getLocation();
  const { restaurants, total, page, pages } = await listRestaurants(parseFilters(params), place);
  return (
    <div className="wrap pt-8">
      <h1 className="display text-4xl md:text-5xl">Eat well in {place.area}</h1>
      <SearchBox className="mt-5 lg:hidden" />
      <div className="mt-6"><Filters /></div>
      <p className="mt-7 text-muted" role="status">{plural(total, "restaurant")}</p>
      {restaurants.length ? (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-9 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">{restaurants.map((r, i) => <RestaurantCard key={r.id} r={r} priority={i < 3} />)}</div>
      ) : <EmptyState icon={SearchX} title="No restaurant fits all of that" action={{ href: "/discover", label: "Clear filters" }}>Remove a filter, or let MealMate look for you.</EmptyState>}
      <Pager page={page} pages={pages} href={(p) => `/discover?${new URLSearchParams({ ...params, page: String(p) })}`} />
    </div>
  );
}

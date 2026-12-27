import type { Metadata } from "next";
import { Search, SearchX } from "lucide-react";
import { DishCard } from "@/components/shop/dish-card";
import { SearchBox } from "@/components/shop/header";
import { RestaurantCard } from "@/components/shop/restaurant-card";
import { SearchDiet } from "@/components/shop/search-diet";
import { EmptyState } from "@/components/ui/bits";
import { parseFilters } from "@/lib/filters";
import { plural } from "@/lib/format";
import { listRestaurants, searchDishes } from "@/server/services/catalog";
import { getLocation } from "@/server/services/location";

export const metadata: Metadata = { title: "Search" };
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const f = parseFilters(await searchParams);
  const q = f.q ?? "";
  const place = await getLocation();
  const diet = f.diet === "veg" || f.diet === "vegan" ? f.diet : undefined;
  const [dishes, { restaurants }] = q ? await Promise.all([searchDishes(q, { diet }), listRestaurants({ q }, place)]) : [[], { restaurants: [] }];
  return (
    <div className="wrap pt-8">
      <h1 className="display text-4xl md:text-5xl">{q ? `Results for “${q}”` : "Search"}</h1>
      <SearchBox key={q} initial={q} className="mt-5 max-w-xl" autoFocus={!q} />
      {!q ? <EmptyState icon={Search} title="What are you craving?">Search for a dish like “biryani”, or a restaurant by name.</EmptyState> : (
        <>
          <div className="mt-6"><SearchDiet /></div>
          {dishes.length === 0 && restaurants.length === 0 && <EmptyState icon={SearchX} title={`Nothing matches “${q}”`} action={{ href: "/discover", label: "Browse restaurants" }}>Check the spelling, or try a broader word like “rice” or “noodles”.</EmptyState>}
          {dishes.length > 0 && <section className="mt-8"><h2 className="display text-2xl">{plural(dishes.length, "dish", "dishes")}</h2><div className="mt-5 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-8 sm:grid-cols-[repeat(3,minmax(0,1fr))] sm:gap-x-6 lg:grid-cols-[repeat(4,minmax(0,1fr))]">{dishes.map((d) => <DishCard key={d.id} dish={d} />)}</div></section>}
          {restaurants.length > 0 && <section className="mt-14"><h2 className="display text-2xl">Restaurants</h2><div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-9 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">{restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}</div></section>}
        </>
      )}
    </div>
  );
}

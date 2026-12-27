import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { DishCard } from "@/components/shop/dish-card";
import { RestaurantCard } from "@/components/shop/restaurant-card";
import { EmptyState } from "@/components/ui/bits";
import { pageUser } from "@/server/auth/session";
import { getFavorites } from "@/server/services/account";
import { getLocation } from "@/server/services/location";

export const metadata: Metadata = { title: "Favourites" };
export default async function Favorites() {
  const user = await pageUser("customer", "/favorites");
  const { restaurants, dishes } = await getFavorites(user.id, await getLocation());
  return (
    <div className="wrap pt-8">
      <h1 className="display text-4xl md:text-5xl">Favourites</h1>
      {!restaurants.length && !dishes.length && <EmptyState icon={Heart} title="Nothing saved yet" action={{ href: "/discover", label: "Browse restaurants" }}>Tap the heart on a dish or restaurant. MealMate uses your favourites too.</EmptyState>}
      {dishes.length > 0 && <section className="mt-8"><h2 className="display text-2xl">Dishes</h2><div className="mt-5 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-4 gap-y-8 sm:grid-cols-[repeat(3,minmax(0,1fr))] sm:gap-x-6 lg:grid-cols-[repeat(4,minmax(0,1fr))]">{dishes.map((d) => <DishCard key={d.id} dish={d} />)}</div></section>}
      {restaurants.length > 0 && <section className="mt-12"><h2 className="display text-2xl">Restaurants</h2><div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-9 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">{restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)}</div></section>}
    </div>
  );
}

import Image from "@/components/photo";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DishCard } from "@/components/shop/dish-card";
import { BuilderTeaser, Hero, Offers, Row } from "@/components/shop/home";
import { RestaurantCard } from "@/components/shop/restaurant-card";
import { buttonStyles } from "@/components/ui/button";
import { getUser } from "@/server/auth/session";
import { healthyDishes, listRestaurants, surplusDishes } from "@/server/services/catalog";
import { getLocation } from "@/server/services/location";
import { recommendDishes } from "@/server/services/meals";
import { listOrders } from "@/server/services/orders";
import { CATEGORIES } from "@/lib/catalog";
import { orderCode } from "@/lib/format";
import { ACTIVE, STATUS_LABEL } from "@/lib/order-status";

export default async function Home() {
  const [user, place] = await Promise.all([getUser("customer"), getLocation()]);
  const [trending, picks, surplus, healthy, live] = await Promise.all([
    listRestaurants({ sort: "popular" }, place), recommendDishes(user?.id, place, 10), surplusDishes(8), healthyDishes(8), user ? listOrders({ userId: user.id, statuses: ACTIVE, size: 1 }) : null,
  ]);
  const active = live?.orders[0];
  return (
    <>
      {active && (
        <div className="wrap pt-4"><Link href={`/track/${active.id}`} className="flex items-center justify-between gap-4 rounded-2xl bg-green-soft px-5 py-3.5 text-green-ink transition-opacity hover:opacity-85"><span><strong className="font-semibold">{STATUS_LABEL[active.status]}</strong><span className="block text-sm">{orderCode(active.number)} from {active.restaurant}</span></span><span className="flex shrink-0 items-center gap-2 font-semibold">Track<ArrowRight className="size-4" aria-hidden /></span></Link></div>
      )}
      <Hero />
      <div className="grid gap-16 pt-10 md:gap-24 md:pt-14">
        <section className="wrap" aria-label="Popular categories">
          <ul className="scroller -mx-4 gap-4 px-4 md:mx-0 md:grid md:grid-cols-8 md:gap-5 md:px-0">
            {CATEGORIES.map((c) => (
              <li key={c.slug} className="w-22 shrink-0 md:w-auto"><Link href={`/discover?category=${c.slug}`} className="group grid justify-items-center gap-2.5 rounded-2xl text-center font-medium"><span className="relative aspect-square w-full overflow-hidden rounded-full bg-subtle"><Image src={c.image} alt="" fill sizes="140px" className="object-cover transition-transform duration-500 group-hover:scale-110" /></span>{c.label}</Link></li>
            ))}
          </ul>
        </section>

        <Row title={user ? `Picked for you, ${user.name.split(" ")[0]}` : "Good right now"} intro={user ? "Based on your diet, past orders and what sells at this hour." : "What people near you order at this hour."}>
          {picks.map((d) => <DishCard key={d.id} dish={d} reasons={d.reasons} />)}
        </Row>

        <section className="wrap">
          <div className="flex items-end justify-between gap-4"><h2 className="display text-[1.75rem] md:text-4xl">Trending in {place.area}</h2><Link href="/discover" className={buttonStyles({ variant: "ghost", size: "sm" })}>All restaurants</Link></div>
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-9 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">{trending.restaurants.slice(0, 6).map((r) => <RestaurantCard key={r.id} r={r} />)}</div>
        </section>

        {surplus.length > 0 && (
          <div className="bg-green-soft py-14 md:py-20"><Row title="Too good to waste" intro="Fresh portions kitchens would otherwise throw away tonight, at a lower price." href="/discover?surplus=1">{surplus.map((d) => <DishCard key={d.id} dish={d} surplus />)}</Row></div>
        )}

        <BuilderTeaser />
        <section className="wrap"><h2 className="display text-[1.75rem] md:text-4xl">Offers today</h2><div className="mt-6"><Offers /></div></section>
        <Row title="Lighter meals" intro="Dishes restaurants list as light, less oily or high in protein." href="/discover?category=healthy">{healthy.map((d) => <DishCard key={d.id} dish={d} />)}</Row>
      </div>
    </>
  );
}

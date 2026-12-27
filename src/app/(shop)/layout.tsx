import Link from "next/link";
import { Live } from "@/components/live";
import { Logo } from "@/components/logo";
import { BottomNav, Header } from "@/components/shop/header";
import { MealMateButton } from "@/components/shop/mealmate-panel";
import { ShopProvider } from "@/components/shop/provider";
import { getOwner, getUser } from "@/server/auth/session";
import { isDemo } from "@/server/env";
import { favoriteIds, listAddresses, listNotifications } from "@/server/services/account";
import { getCart } from "@/server/services/cart";
import { publicCoupons } from "@/server/services/catalog";
import { getLocation } from "@/server/services/location";
import { mealmateEngine } from "@/server/services/meals";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [user, owner, place] = await Promise.all([getUser("customer"), getOwner(), getLocation()]);
  const [cart, favorites, coupons, addresses, notices] = await Promise.all([
    getCart(owner, place), favoriteIds(user?.id), publicCoupons(user?.id), user ? listAddresses(user.id) : [], user ? listNotifications(user.id) : null,
  ]);
  return (
    <ShopProvider cart={cart} favorites={favorites} coupons={coupons} demo={isDemo()} engine={mealmateEngine()} user={user && { id: user.id, name: user.name, email: user.email }}>
      {isDemo() && <DemoBar />}
      <Header place={place} unread={notices?.unread ?? 0} addresses={addresses.map(({ id, label, line1, area }) => ({ id, label, line1, area }))} />
      <main id="main" className="min-h-[70dvh] pb-24 md:pb-16">{children}</main>
      <Footer />
      <BottomNav />
      <MealMateButton />
      {user && <Live role="customer" />}
    </ShopProvider>
  );
}
const DemoBar = () => (
  <p className="bg-night px-4 py-1.5 text-center text-sm text-on-night">Demo mode: sample restaurants, simulated payments. <Link href="/demo" className="font-semibold underline underline-offset-4">Open the control room</Link></p>
);
function Footer() {
  const col = "grid content-start gap-2 [&_a]:w-fit [&_a]:text-muted [&_a:hover]:text-ink [&_a:hover]:underline [&_a]:underline-offset-4";
  return (
    <footer className="border-t border-line bg-surface pb-20 md:pb-0">
      <div className="wrap grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div><Logo /><p className="mt-3 max-w-xs text-muted">Complete meals from local kitchens, chosen around your budget and taste.</p></div>
        <nav aria-label="Order" className={col}><h2 className="font-semibold">Order</h2><Link href="/discover">Restaurants</Link><Link href="/smart-meal-builder">Smart Meal Builder</Link><Link href="/meal-mate">MealMate</Link><Link href="/discover?surplus=1">Surplus deals</Link></nav>
        <nav aria-label="Your account" className={col}><h2 className="font-semibold">Your account</h2><Link href="/orders">Orders</Link><Link href="/favorites">Favourites</Link><Link href="/profile">Profile</Link></nav>
        <nav aria-label="Work with us" className={col}><h2 className="font-semibold">Work with us</h2><Link href="/signup?role=restaurant">Add your restaurant</Link><Link href="/signup?role=delivery">Deliver with us</Link><Link href="/partner/dashboard">Partner portal</Link><Link href="/delivery/dashboard">Delivery portal</Link></nav>
      </div>
      <p className="wrap border-t border-line py-5 text-sm text-muted">Dietary labels and allergens are declared by restaurants. Photography from Unsplash.</p>
    </footer>
  );
}

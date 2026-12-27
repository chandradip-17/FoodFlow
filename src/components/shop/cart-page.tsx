"use client";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Card, EmptyState } from "../ui/bits";
import { Button, buttonStyles } from "../ui/button";
import { CartLines, CouponBox, FreeDeliveryNudge, TotalsList } from "./cart-parts";
import { useShop } from "./provider";

export function CartPage() {
  const { cart, clear, busy } = useShop();
  if (!cart.restaurant) return <div className="wrap pt-8"><h1 className="sr-only">Your cart</h1><EmptyState icon={ShoppingBag} title="Your cart is empty" action={{ href: "/discover", label: "Browse restaurants" }}>Find something you like, or ask MealMate to put a meal together.</EmptyState></div>;
  return (
    <div className="wrap pt-8">
      <h1 className="display text-4xl md:text-5xl">Your cart</h1>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="text-muted">From <Link href={`/restaurants/${cart.restaurant.slug}`} className="font-semibold text-ink underline underline-offset-4">{cart.restaurant.name}</Link>, about {cart.etaMinutes} minutes away</p><Button variant="ghost" size="sm" disabled={busy} onClick={clear}>Clear cart</Button></div>
      <div className="mt-4 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div><CartLines /><Link href={`/restaurants/${cart.restaurant.slug}`} className={cn(buttonStyles({ variant: "outline" }), "mt-4")}>Add more dishes</Link></div>
        <Card className="grid gap-5 p-5 lg:sticky lg:top-24">
          <FreeDeliveryNudge /><CouponBox /><TotalsList totals={cart.totals} couponCode={cart.coupon?.applied ? cart.coupon.code : null} />
          {cart.blocker && <p role="status" className="text-sm font-medium text-amber-ink">{cart.blocker}</p>}
          <Link href="/checkout" aria-disabled={cart.blocker ? true : undefined} tabIndex={cart.blocker ? -1 : undefined} className={cn(buttonStyles({ size: "lg" }), cart.blocker && "pointer-events-none opacity-50")}>Checkout <span className="tnum">{rupees(cart.totals.total)}</span></Link>
        </Card>
      </div>
    </div>
  );
}

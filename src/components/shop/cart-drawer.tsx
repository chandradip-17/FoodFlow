"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Clock, ShoppingBag } from "lucide-react";
import { rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { EmptyState } from "../ui/bits";
import { Button, buttonStyles } from "../ui/button";
import { Dialog, Sheet } from "../ui/overlay";
import { CartLines, CouponBox, FreeDeliveryNudge, TotalsList } from "./cart-parts";
import { useShop } from "./provider";

export function CartDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { cart, clear, busy } = useShop();
  const path = usePathname();
  useEffect(() => { onOpenChange(false); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Sheet title="Your cart" action={cart.count > 0 && <Button variant="ghost" size="sm" disabled={busy} onClick={clear}>Clear</Button>}>
        {!cart.restaurant ? (
          <EmptyState icon={ShoppingBag} title="Nothing here yet" action={{ href: "/discover", label: "Browse restaurants" }}>Add a dish, or ask MealMate to build a meal for you.</EmptyState>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-5">
              <div className="flex items-center justify-between gap-3 border-b border-line py-4">
                <Link href={`/restaurants/${cart.restaurant.slug}`} className="font-semibold underline-offset-4 hover:underline">{cart.restaurant.name}</Link>
                <span className="flex items-center gap-1.5 text-sm text-muted"><Clock className="size-4" aria-hidden />{cart.etaMinutes} min</span>
              </div>
              <CartLines />
              <div className="grid gap-4 border-t border-line py-4"><FreeDeliveryNudge /><CouponBox /><TotalsList totals={cart.totals} couponCode={cart.coupon?.applied ? cart.coupon.code : null} /></div>
            </div>
            <div className="border-t border-line bg-surface p-4 sm:px-5">
              {cart.blocker && <p role="status" className="mb-3 text-sm font-medium text-amber-ink">{cart.blocker}</p>}
              <div className="flex gap-2">
                <Link href="/cart" className={buttonStyles({ variant: "outline" })}>View cart</Link>
                <Link href="/checkout" aria-disabled={cart.blocker ? true : undefined} tabIndex={cart.blocker ? -1 : undefined} className={cn(buttonStyles(), "flex-1", cart.blocker && "pointer-events-none opacity-50")}>Checkout <span className="tnum">{rupees(cart.totals.total)}</span></Link>
              </div>
            </div>
          </>
        )}
      </Sheet>
    </Dialog>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bike, Boxes, ChartColumn, ClipboardList, LayoutDashboard, LogOut, Store, TicketPercent, Users, UtensilsCrossed } from "lucide-react";
import type { Role } from "@/lib/demo";
import { cn } from "@/lib/cn";
import { Live } from "../live";
import { Logo } from "../logo";
import { NotificationBell, useSignOut } from "../shop/header";
import { ThemeToggle } from "../theme-toggle";
import { Button } from "../ui/button";

const NAV = {
  restaurant: { suffix: "Partner", items: [["/partner/dashboard", "Overview", LayoutDashboard], ["/partner/orders", "Orders", ClipboardList], ["/partner/menu", "Menu", UtensilsCrossed], ["/partner/inventory", "Stock", Boxes], ["/partner/analytics", "Demand", ChartColumn]] },
  admin: { suffix: "Admin", items: [["/admin/dashboard", "Overview", LayoutDashboard], ["/admin/orders", "Orders", ClipboardList], ["/admin/restaurants", "Restaurants", Store], ["/admin/users", "Users", Users], ["/admin/coupons", "Coupons", TicketPercent]] },
  delivery: { suffix: "Delivery", items: [["/delivery/dashboard", "Overview", LayoutDashboard], ["/delivery/assignments", "Deliveries", Bike]] },
} as const;

export function PortalShell({ role, name, place, unread, children }: { role: Exclude<Role, "customer">; name: string; place?: string; unread: number; children: React.ReactNode }) {
  const path = usePathname();
  const signOut = useSignOut(role, `/login?role=${role}`);
  const { suffix, items } = NAV[role];
  const home = items[0][0];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-4 lg:flex">
        <Logo href={home} className="px-2 py-1.5" />
        <p className="mt-4 px-3"><span className="block truncate font-semibold">{place ?? name}</span><span className="text-sm text-muted">{suffix} portal</span></p>
        <nav aria-label={`${suffix} portal`} className="mt-5 grid gap-1">{items.map(([href, label, Icon]) => { const on = path.startsWith(href); return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("flex h-11 items-center gap-3 rounded-xl px-3 font-medium transition-colors", on ? "bg-brand-soft text-brand-ink" : "text-muted hover:bg-subtle hover:text-ink")}><Icon className="size-5" aria-hidden />{label}</Link>; })}</nav>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3"><span className="min-w-0 truncate px-2 text-sm">{name}</span><Button variant="ghost" size="icon-sm" aria-label="Log out" onClick={signOut}><LogOut aria-hidden /></Button></div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-line bg-bg px-4 md:px-8">
          <Logo href={home} className="lg:hidden" /><span className="hidden min-w-0 truncate text-muted lg:block">{place ?? "FoodFlow"}</span>
          <div className="flex items-center"><ThemeToggle /><NotificationBell role={role} unread={unread} /><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Log out" onClick={signOut}><LogOut aria-hidden /></Button></div>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl animate-page px-4 pb-28 pt-6 md:px-8 lg:pb-16">{children}</main>
      </div>
      <nav aria-label={`${suffix} portal sections`} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">{items.map(([href, label, Icon]) => { const on = path.startsWith(href); return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium", on ? "text-brand-ink" : "text-muted")}><Icon className="size-5.5" aria-hidden />{label}</Link>; })}</nav>
      <Live role={role} onNew />
    </div>
  );
}

"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { DropdownMenu as Menu, Popover } from "radix-ui";
import { motion } from "framer-motion";
import { Bell, ChevronDown, Heart, House, LogOut, MapPin, Receipt, Search, ShoppingBag, Store, User, X } from "lucide-react";
import { toast } from "sonner";
import { api, messageOf } from "@/lib/api";
import { AREA_NAMES } from "@/lib/catalog";
import { dayTime } from "@/lib/format";
import type { Role } from "@/lib/demo";
import { cn } from "@/lib/cn";
import { Logo } from "../logo";
import { ThemeToggle } from "../theme-toggle";
import { buttonStyles } from "../ui/button";
import { Dialog, DialogContent, DialogTrigger } from "../ui/overlay";
import { MealMateAvatar } from "./mealmate-avatar";
import { useShop } from "./provider";

type Place = { label: string; area: string; addressId?: string };
type Address = { id: string; label: string; line1: string; area: string };

export function LocationPicker({ place, addresses }: { place: Place; addresses: Address[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const choose = async (value: string) => {
    try { await api("/place", "POST", { place: value }); setOpen(false); router.refresh(); } catch (e) { toast.error(messageOf(e)); }
  };
  const row = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-subtle aria-pressed:bg-brand-soft";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2 py-2 text-left transition-colors hover:bg-subtle" aria-label={`Deliver to ${place.label}. Change location`}>
        <MapPin className="size-5 shrink-0 text-brand-ink" aria-hidden />
        <span className="min-w-0 truncate font-semibold">{place.label}{place.label !== place.area && <span className="hidden font-normal text-muted sm:inline"> {place.area}</span>}</span>
        <ChevronDown className="hidden size-4 shrink-0 text-muted min-[400px]:block" aria-hidden />
      </DialogTrigger>
      <DialogContent title="Where should we deliver?" description="Delivery times and fees change with the distance from each kitchen.">
        <div className="min-h-0 overflow-y-auto p-5 pt-4 sm:px-6">
          {addresses.length > 0 && <><h3 className="mb-1 text-sm font-semibold">Saved addresses</h3><ul className="mb-4">{addresses.map((a) => <li key={a.id}><button type="button" className={row} aria-pressed={place.addressId === a.id} onClick={() => choose(a.id)}><House className="size-5 shrink-0 text-muted" aria-hidden /><span className="min-w-0"><span className="block font-medium">{a.label}</span><span className="block truncate text-sm text-muted">{a.line1}, {a.area}</span></span></button></li>)}</ul></>}
          <h3 className="mb-1 text-sm font-semibold">Areas in Bengaluru</h3>
          <ul className="grid grid-cols-2 gap-1">{AREA_NAMES.map((a) => <li key={a}><button type="button" className={row} aria-pressed={!place.addressId && place.area === a} onClick={() => choose(a)}><MapPin className="size-4 shrink-0 text-muted" aria-hidden />{a}</button></li>)}</ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Suggestions = { restaurants: { name: string; slug: string }[]; dishes: { name: string; slug: string; restaurant: string }[] };
export function SearchBox({ className, autoFocus, initial = "" }: { className?: string; autoFocus?: boolean; initial?: string }) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState(initial);
  const [found, setFound] = useState<Suggestions | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return; }
    let live = true;
    const t = setTimeout(() => api<Suggestions>(`/search/suggest?q=${encodeURIComponent(q.trim())}`).then((r) => { if (live) { setFound(r); setActive(-1); } }).catch(() => {}), 180);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  const options = found ? [...found.restaurants.map((r) => ({ label: r.name, note: "Restaurant", href: `/restaurants/${r.slug}` })), ...found.dishes.map((d) => ({ label: d.name, note: d.restaurant, href: `/restaurants/${d.slug}?q=${encodeURIComponent(d.name)}` }))] : [];
  const go = (href: string) => { setOpen(false); router.push(href); };
  const show = open && options.length > 0;
  return (
    <form ref={box} role="search" className={cn("relative", className)} onSubmit={(e) => { e.preventDefault(); if (active >= 0 && options[active]) go(options[active].href); else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`); }}
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
      <input value={q} autoFocus={autoFocus} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} type="text" inputMode="search" enterKeyHint="search" maxLength={60}
        role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined} aria-label="Search dishes and restaurants" placeholder="Search dishes or restaurants"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (!show || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
          e.preventDefault(); setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + options.length + (a < 0 && e.key === "ArrowUp" ? 1 : 0)) % options.length);
        }}
        className="h-11 w-full rounded-full border border-line bg-surface pl-11 pr-10 placeholder:text-muted hover:border-muted" />
      {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-subtle"><X className="size-4" aria-hidden /></button>}
      {show && (
        <ul id={listId} role="listbox" aria-label="Suggestions" className="absolute inset-x-0 top-full z-40 mt-2 animate-pop overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-lift">
          {options.map((o, i) => (
            <li key={o.href + o.label} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => go(o.href)} onMouseEnter={() => setActive(i)} className={cn("flex w-full items-baseline justify-between gap-4 rounded-xl px-3 py-2.5 text-left", i === active && "bg-subtle")}><span className="min-w-0 truncate font-medium">{o.label}</span><span className="shrink-0 text-sm text-muted">{o.note}</span></button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

type Notice = { id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string };
export function NotificationBell({ role, unread }: { role: Role; unread: number }) {
  const [items, setItems] = useState<Notice[] | null>(null);
  const [cleared, setCleared] = useState<number | null>(null);
  const count = cleared === unread ? 0 : unread;
  const onOpen = async (o: boolean) => {
    if (!o) return;
    try { setItems((await api<{ items: Notice[] }>(`/notifications?as=${role}`)).items); await api(`/notifications?as=${role}`, "POST", {}); setCleared(unread); } catch (e) { toast.error(messageOf(e)); }
  };
  return (
    <Popover.Root onOpenChange={onOpen}>
      <Popover.Trigger className="relative grid size-11 place-items-center rounded-full transition-colors hover:bg-subtle" aria-label={count ? `Notifications, ${count} unread` : "Notifications"}>
        <Bell className="size-5" aria-hidden />
        {count > 0 && <span aria-hidden className="tnum absolute right-1 top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-brand px-1 text-[0.7rem] font-bold text-on-brand">{count}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={12} className="z-50 max-h-[70dvh] w-[min(23rem,calc(100vw-1.5rem))] animate-pop overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-lift">
          <h2 className="px-3 py-2 font-semibold">Notifications</h2>
          {items === null ? <p className="px-3 pb-3 text-muted">Loading</p> : items.length === 0 ? <p className="px-3 pb-4 text-muted">Nothing yet. Order updates will show up here.</p> : (
            <ul>{items.map((n) => <li key={n.id}><Popover.Close asChild><Link href={n.href ?? "#"} className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-subtle"><span className={cn("block", !n.readAt && "font-semibold")}>{n.title}</span><span className="block text-sm text-muted">{n.body}</span><time className="text-xs text-muted">{dayTime(n.createdAt)}</time></Link></Popover.Close></li>)}</ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function useSignOut(role: Role, to: string) {
  const router = useRouter();
  return async () => { try { await api("/auth/logout", "POST", { role }); router.push(to); router.refresh(); } catch (e) { toast.error(messageOf(e)); } };
}
function AccountMenu() {
  const { user } = useShop();
  const signOut = useSignOut("customer", "/");
  if (!user) return <><Link href="/login" className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "h-10")}>Log in</Link><Link href="/signup" className={cn(buttonStyles({ variant: "dark", size: "sm" }), "hidden h-10 sm:inline-flex")}>Sign up</Link></>;
  const item = "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 outline-none data-[highlighted]:bg-subtle [&_svg]:size-4.5 [&_svg]:text-muted";
  return (
    <Menu.Root>
      <Menu.Trigger className="hidden size-11 place-items-center rounded-full transition-colors hover:bg-subtle md:grid" aria-label="Account menu"><span className="grid size-8 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-ink">{user.name[0]}</span></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={8} className="z-50 w-60 animate-pop rounded-2xl border border-line bg-surface p-1.5 shadow-lift">
          <p className="px-3 py-2"><span className="block font-semibold">{user.name}</span><span className="block truncate text-sm text-muted">{user.email}</span></p>
          {([["/profile", "Profile", User], ["/orders", "Orders", Receipt], ["/favorites", "Favourites", Heart]] as const).map(([href, label, Icon]) => <Menu.Item key={href} asChild><Link href={href} className={item}><Icon aria-hidden />{label}</Link></Menu.Item>)}
          <Menu.Separator className="my-1.5 h-px bg-line" />
          <Menu.Item className={item} onSelect={signOut}><LogOut aria-hidden />Log out</Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

function CartButton() {
  const { cart, openCart } = useShop();
  return (
    <button type="button" onClick={openCart} aria-label={`Cart, ${cart.count} items`} className="relative grid size-11 place-items-center rounded-full transition-colors hover:bg-subtle">
      <ShoppingBag className="size-5" aria-hidden />
      {cart.count > 0 && <motion.span key={cart.count} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 15 }} aria-hidden className="tnum absolute right-1 top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-brand px-1 text-[0.7rem] font-bold text-on-brand">{cart.count}</motion.span>}
    </button>
  );
}

export function Header({ place, addresses, unread }: { place: Place; addresses: Address[]; unread: number }) {
  const { user, openMealMate } = useShop();
  const path = usePathname();
  const link = (href: string) => cn("rounded-full px-3 py-2 font-medium transition-colors hover:bg-subtle", path.startsWith(href) && "bg-subtle");
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className="wrap flex h-16 items-center gap-2 md:gap-3">
        <Logo />
        <div className="min-w-0 flex-1 md:flex-none"><LocationPicker place={place} addresses={addresses} /></div>
        <SearchBox className="hidden min-w-0 max-w-md flex-1 lg:block" />
        <nav aria-label="Main" className="ml-auto hidden items-center md:flex">
          <Link href="/discover" className={link("/discover")}>Discover</Link>
          <Link href="/smart-meal-builder" className={link("/smart-meal-builder")}>Build a meal</Link>
          <button type="button" onClick={() => openMealMate()} className={cn(link("/meal-mate"), "hidden xl:block")}>MealMate</button>
        </nav>
        <div className="flex items-center">
          <span className="hidden sm:block"><ThemeToggle /></span>
          {user && <NotificationBell role="customer" unread={unread} />}
          <CartButton />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const path = usePathname();
  const { openMealMate, user } = useShop();
  if (path.startsWith("/checkout")) return null;
  const tab = (href: string, label: string, Icon: typeof House) => {
    const on = href === "/" ? path === "/" : path.startsWith(href);
    return <Link href={href} aria-current={on ? "page" : undefined} className={cn("flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium", on ? "text-brand-ink" : "text-muted")}><Icon className="size-5.5" aria-hidden />{label}</Link>;
  };
  return (
    <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {tab("/", "Home", House)}{tab("/discover", "Discover", Store)}
      <button type="button" onClick={() => openMealMate()} className="flex flex-1 flex-col items-center gap-0.5 pb-2 text-xs font-medium"><MealMateAvatar className="-mt-5 size-12 rounded-full shadow-lift" />MealMate</button>
      {tab("/orders", "Orders", Receipt)}{user ? tab("/profile", "Account", User) : tab("/login", "Log in", User)}
    </nav>
  );
}

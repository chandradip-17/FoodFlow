"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Banknote, Clock, CreditCard, Plus, ShoppingBag, Smartphone } from "lucide-react";
import type { CartView } from "@/server/services/cart";
import type { PaymentOptions } from "@/server/payments";
import { api, ApiError, messageOf } from "@/lib/api";
import { plural, rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Card, DietMark, EmptyState, Skeleton } from "../ui/bits";
import { Button } from "../ui/button";
import { Check2, Input } from "../ui/form";
import { AddressForm, type SavedAddress } from "./address-form";
import { CouponBox, TotalsList } from "./cart-parts";
import { PayDialog } from "./payment";
import { useShop } from "./provider";

type Method = "upi" | "card" | "cod";
const choice = (on: boolean) => cn("flex min-h-16 items-start gap-3 rounded-2xl border bg-surface p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink", on ? "border-brand bg-brand-soft" : "border-line hover:border-muted");

export function Checkout({ addresses: saved, selected, area, payments, razorpayKey }: { addresses: SavedAddress[]; selected: string | null; area: string; payments: PaymentOptions; razorpayKey: string | null }) {
  const router = useRouter();
  const { cart } = useShop();
  const [addresses, setAddresses] = useState(saved);
  const [addressId, setAddressId] = useState(selected);
  const [adding, setAdding] = useState(saved.length === 0);
  const [prefs, setPrefs] = useState({ contactless: false, noCutlery: true, deliveryNote: "" });
  const [method, setMethod] = useState<Method>(payments.online ? "upi" : "cod");
  const [quote, setQuote] = useState<CartView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const key = useRef<string>(undefined);

  useEffect(() => {
    if (!addressId || !cart.count) return setQuote(null);
    let live = true;
    api<CartView>(`/checkout/quote?addressId=${addressId}`).then((q) => live && setQuote(q)).catch((e) => live && setError(messageOf(e)));
    return () => { live = false; };
  }, [addressId, cart]);

  const finish = (id: string) => { setDone(true); router.push(`/track/${id}?placed=1`); router.refresh(); };
  const place = async () => {
    if (!quote || !addressId) return;
    setPlacing(true); setError(null);
    key.current ??= crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`; // the same key on retry can never create a second order
    try {
      const order = await api<{ id: string }>("/orders", "POST", { addressId, paymentMethod: method, ...prefs, idempotencyKey: key.current, expectedTotal: quote.totals.total });
      if (method === "cod") finish(order.id); else { setDone(true); setPaying(order.id); }
    } catch (e) {
      setError(messageOf(e)); setPlacing(false);
      if (e instanceof ApiError && e.status === 409) api<CartView>(`/checkout/quote?addressId=${addressId}`).then(setQuote).catch(() => {});
    }
  };
  const dialog = <PayDialog orderId={paying} razorpayKey={razorpayKey} onPaid={() => finish(paying!)} onClose={() => { router.push(`/orders/${paying}`); router.refresh(); }} />;
  if (done) return <div className="wrap grid min-h-[60dvh] place-items-center"><p role="status" className="text-lg text-muted">{paying ? "Waiting for your payment" : "Sending your order to the kitchen"}</p>{dialog}</div>;
  if (!cart.restaurant) return <div className="wrap pt-8"><h1 className="sr-only">Checkout</h1><EmptyState icon={ShoppingBag} title="Nothing to check out" action={{ href: "/discover", label: "Browse restaurants" }}>Your cart is empty.</EmptyState></div>;
  const h2 = "display mb-4 text-2xl";
  const methods: [Method, string, string, typeof Banknote][] = [
    ...(payments.online ? [["upi", "UPI", payments.online === "simulator" ? "Simulated in demo mode" : "Google Pay, PhonePe and others", Smartphone], ["card", "Credit or debit card", payments.online === "simulator" ? "Simulated in demo mode" : "Entered in Razorpay’s secure window", CreditCard]] as [Method, string, string, typeof Banknote][] : []),
    ["cod", "Cash on delivery", "Pay the rider when it arrives", Banknote],
  ];
  return (
    <div className="wrap pt-8">
      <h1 className="display text-4xl md:text-5xl">Checkout</h1>
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="grid gap-10">
          <section>
            <h2 className={h2}>Deliver to</h2>
            {addresses.length > 0 && (
              <div role="radiogroup" aria-label="Delivery address" className="grid gap-3 sm:grid-cols-2">
                {addresses.map((a) => <label key={a.id} className={choice(addressId === a.id)}><input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} className="mt-1 size-4 accent-brand" /><span className="min-w-0"><span className="block font-semibold">{a.label}</span><span className="block text-sm text-muted">{a.line1}, {a.area} {a.pincode}</span></span></label>)}
              </div>
            )}
            {adding ? <Card className="mt-3 p-5"><AddressForm defaultArea={area} onCancel={addresses.length ? () => setAdding(false) : undefined} onSaved={(a) => { setAddresses((l) => [...l, a]); setAddressId(a.id); setAdding(false); }} /></Card>
              : <Button variant="ghost" size="sm" className="mt-3" onClick={() => setAdding(true)}><Plus aria-hidden />Add another address</Button>}
          </section>
          <section>
            <h2 className={h2}>Delivery preferences</h2>
            <div className="grid gap-4">
              <Check2 checked={prefs.contactless} onCheckedChange={(c) => setPrefs({ ...prefs, contactless: c === true })} label="Leave it at the door" detail="The rider will not ring or knock unless they need help." />
              <Check2 checked={prefs.noCutlery} onCheckedChange={(c) => setPrefs({ ...prefs, noCutlery: c === true })} label="No cutlery, please" detail="Saves plastic when you are eating at home." />
              <label className="grid gap-1.5 text-sm font-semibold">Note for the rider (optional)<Input className="font-normal" maxLength={200} value={prefs.deliveryNote} onChange={(e) => setPrefs({ ...prefs, deliveryNote: e.target.value })} placeholder="Gate 2, call on arrival" /></label>
            </div>
          </section>
          <section>
            <h2 className={h2}>Pay with</h2>
            <div role="radiogroup" aria-label="Payment method" className="grid gap-3 sm:grid-cols-2">
              {methods.map(([v, label, detail, Icon]) => <label key={v} className={choice(method === v)}><input type="radio" name="method" checked={method === v} onChange={() => setMethod(v)} className="mt-1 size-4 accent-brand" /><span className="min-w-0 flex-1"><span className="block font-semibold">{label}</span><span className="block text-sm text-muted">{detail}</span></span><Icon className="size-5 text-muted" aria-hidden /></label>)}
            </div>
          </section>
        </div>
        <Card className="p-5 lg:sticky lg:top-24">
          <h2 className="font-semibold">{cart.restaurant.name}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted"><Clock className="size-4" aria-hidden />{quote ? `About ${quote.etaMinutes} min` : "Working out the time"}, {plural(cart.count, "item")}</p>
          <ul className="my-4 grid gap-2 border-y border-line py-4">{cart.lines.map((l) => <li key={l.id} className="flex items-start gap-2 text-[0.95rem]"><DietMark diet={l.diet} className="mt-1 size-3.5" /><span className="min-w-0 flex-1"><span className="tnum">{l.quantity} × </span>{l.name}{l.options.length > 0 && <span className="block text-sm text-muted">{l.options.map((o) => o.name).join(", ")}</span>}</span><span className="tnum">{rupees(l.unitPrice * l.quantity)}</span></li>)}</ul>
          <CouponBox />
          <div className="mt-5" aria-live="polite">{quote ? <TotalsList totals={quote.totals} couponCode={quote.coupon?.applied ? quote.coupon.code : null} /> : addressId ? <Skeleton className="h-32" /> : <p className="text-sm text-muted">Add an address to see delivery and tax.</p>}</div>
          {(error || quote?.blocker) && <p role="alert" className="mt-4 rounded-xl bg-red-soft px-4 py-3 text-sm text-red">{error ?? quote?.blocker}</p>}
          <Button size="lg" className="mt-5 w-full" loading={placing} disabled={!quote || Boolean(quote.blocker) || adding && !addressId} onClick={place}>{method === "cod" ? "Place order" : "Continue to payment"}{quote && <span className="tnum">{rupees(quote.totals.total)}</span>}</Button>
          <Link href="/cart" className="mt-3 block text-center text-sm text-muted underline underline-offset-4">Change items</Link>
        </Card>
      </div>
      {dialog}
    </div>
  );
}

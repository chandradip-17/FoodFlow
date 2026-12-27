"use client";
import Image from "@/components/photo";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUp, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { toast } from "sonner";
import { photo } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { Button, buttonStyles } from "../ui/button";
import { Stepper } from "../ui/stepper";
import { MealMateAvatar } from "./mealmate-avatar";
import { useShop } from "./provider";

const STARTERS = ["Vegetarian dinner for two under ₹500", "Spicy but not oily", "High-protein lunch under ₹300"];
export function Hero() {
  const { openMealMate } = useShop();
  const [text, setText] = useState("");
  return (
    <section className="wrap pt-4 md:pt-5">
      <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-night text-on-night md:rounded-[2.25rem]">
        <div className="relative z-10 grid content-center gap-5 p-6 pb-2 sm:p-10 md:min-h-[33rem] md:max-w-[34rem] md:p-12 lg:pl-14 lg:pr-2">
          <h1 className="display text-[clamp(2.6rem,1.6rem+3.4vw,4.35rem)]">Your next meal, intelligently chosen.</h1>
          <p className="max-w-md text-lg text-on-night-muted">Say what you want to spend and eat. MealMate builds the whole meal from kitchens near you.</p>
          <form className="flex items-center gap-2 rounded-full bg-on-night p-1.5 text-night shadow-lift" onSubmit={(e) => { e.preventDefault(); openMealMate(text.trim() || STARTERS[0]); setText(""); }}>
            <MealMateAvatar className="size-10" />
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} aria-label="Tell MealMate what you want to eat" placeholder="Dinner for two under ₹500" className="min-w-0 flex-1 bg-transparent px-1 outline-none placeholder:text-night/60" />
            <Button type="submit" className="max-sm:size-11 max-sm:p-0"><span className="max-sm:sr-only">Find my meal</span><ArrowUp aria-hidden /></Button>
          </form>
          <ul className="flex flex-wrap gap-2">{STARTERS.map((s) => <li key={s}><button type="button" onClick={() => openMealMate(s)} className="rounded-full border border-on-night/30 px-3.5 py-1.5 text-sm transition-colors hover:border-on-night hover:bg-on-night hover:text-night">{s}</button></li>)}</ul>
        </div>
        <div className="relative -z-10 -mt-6 aspect-[5/4] md:absolute md:inset-0 md:mt-0 md:aspect-auto">
          <Image src={photo("1626777552726-4a6b54c97e46", 2000)} alt="A brass thali with rice, naan and seven small bowls of curry, dal and curd" fill preload sizes="(min-width: 1248px) 1184px, 100vw" className="object-cover object-[82%_50%] md:object-right" />
        </div>
      </div>
    </section>
  );
}

/** Horizontal row with real buttons for people who cannot swipe. */
export function Row({ title, intro, href, hrefLabel = "See all", children }: { title: string; intro?: string; href?: string; hrefLabel?: string; children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const move = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.85, behavior: "smooth" });
  return (
    <section>
      <div className="wrap flex items-end justify-between gap-4">
        <div className="min-w-0"><h2 className="display text-[1.75rem] md:text-4xl">{title}</h2>{intro && <p className="mt-1.5 text-muted">{intro}</p>}</div>
        <div className="flex shrink-0 items-center gap-1.5">
          {href && <Link href={href} className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "underline-offset-4")}>{hrefLabel}</Link>}
          <Button variant="outline" size="icon-sm" className="hidden md:inline-flex" aria-label={`Scroll ${title} back`} onClick={() => move(-1)}><ChevronLeft aria-hidden /></Button>
          <Button variant="outline" size="icon-sm" className="hidden md:inline-flex" aria-label={`Scroll ${title} forward`} onClick={() => move(1)}><ChevronRight aria-hidden /></Button>
        </div>
      </div>
      <div ref={row} className="wrap"><div className="scroller -mx-4 mt-6 gap-4 scroll-px-4 px-4 pb-1 md:-mx-8 md:scroll-px-8 md:gap-6 md:px-8 [&>*]:w-[68vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-64">{children}</div></div>
    </section>
  );
}

export function BuilderTeaser() {
  const [people, setPeople] = useState(3);
  const [budget, setBudget] = useState(700);
  return (
    <section className="wrap">
      <div className="grid overflow-hidden rounded-[1.75rem] border border-line bg-surface md:grid-cols-2">
        <div className="relative min-h-60"><Image src={photo("1547592180-85f173990554", 1000)} alt="A pot of stew being cooked with fresh vegetables" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" /></div>
        <div className="grid content-center gap-5 p-6 md:p-12">
          <div><h2 className="display text-[1.75rem] md:text-4xl">Feeding a table on a budget?</h2><p className="mt-2 text-muted">Set the number of people and a limit. Smart Meal Builder works out the best complete meal, delivery and tax included.</p></div>
          <div className="flex items-center justify-between gap-4"><span className="font-semibold">People</span><Stepper value={people} onChange={setPeople} min={1} max={10} label="people" /></div>
          <label className="grid gap-2"><span className="flex justify-between font-semibold">Total budget<output className="tnum">₹{budget}</output></span><input type="range" min={150} max={2500} step={50} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="slider" style={{ "--fill": `${((budget - 150) / 2350) * 100}%` } as React.CSSProperties} /></label>
          <Link href={`/smart-meal-builder?people=${people}&budget=${budget}`} className={buttonStyles({ size: "lg" })}>Build my meal</Link>
        </div>
      </div>
    </section>
  );
}

export function Offers() {
  const { coupons, cart, applyCoupon, openCart } = useShop();
  const use = async (code: string) => {
    if (cart.count) { const problem = await applyCoupon(code); if (problem) toast.error(problem); else openCart(); return; }
    await navigator.clipboard?.writeText(code).catch(() => {});
    toast.success(`${code} copied`, { description: "Paste it in your cart when you order." });
  };
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {coupons.map((c) => (
        <li key={c.code} className="flex flex-col justify-between gap-4 rounded-card bg-brand-soft p-5">
          <p className="text-lg font-semibold leading-snug">{c.description}</p>
          <button type="button" onClick={() => use(c.code)} className="flex items-center justify-between rounded-xl border border-dashed border-brand-ink px-3.5 py-2 font-semibold text-brand-ink transition-colors hover:bg-surface" aria-label={`Use code ${c.code}`}>{c.code}<Copy className="size-4" aria-hidden /></button>
        </li>
      ))}
    </ul>
  );
}

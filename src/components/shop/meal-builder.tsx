"use client";
import { useEffect, useRef, useState } from "react";
import { ChefHat, Wand2 } from "lucide-react";
import type { PlanResult } from "@/server/services/meals";
import { ALLERGENS, CUISINES, DIET_PREFS, SPICE, TAGS, type DietPref, type Tag } from "@/lib/catalog";
import { api, messageOf } from "@/lib/api";
import { plural, rupees } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Card, EmptyState, Skeleton } from "../ui/bits";
import { Button } from "../ui/button";
import { Chip, Select } from "../ui/form";
import { Stepper } from "../ui/stepper";
import { BundleCard } from "./bundle-card";

type Form = { people: number; budget: number; diet: DietPref; spice: number | null; cuisines: string[]; avoidAllergens: string[]; tags: Tag[]; maxMinutes: number | null };
const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function MealBuilder({ initial, run }: { initial: Pick<Form, "people" | "budget" | "diet" | "avoidAllergens">; run: boolean }) {
  const [f, setF] = useState<Form>({ spice: null, cuisines: [], tags: [], maxMinutes: null, ...initial });
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [state, setState] = useState<"idle" | "busy" | string>("idle");
  const results = useRef<HTMLDivElement>(null);
  const patch = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const build = async (form = f) => {
    setState("busy");
    try {
      setPlan(await api<PlanResult>("/meal-builder", "POST", { ...form, budget: form.budget * 100 })); setState("idle");
      if (window.innerWidth < 1024) results.current?.scrollIntoView({ behavior: "smooth" });
    } catch (e) { setState(messageOf(e)); }
  };
  const ran = useRef(false);
  useEffect(() => { if (run && !ran.current) { ran.current = true; void build(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [best, ...others] = plan?.bundles ?? [];
  const label = "text-[0.95rem] font-semibold";
  return (
    <div className="wrap pt-8">
      <h1 className="display text-4xl md:text-5xl">Smart Meal Builder</h1>
      <p className="mt-2 max-w-2xl text-lg text-muted">Give it your limits. It compares every open kitchen and returns the best complete meal, with delivery and tax inside your budget.</p>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[24rem_minmax(0,1fr)]">
        <Card className="p-5 md:p-6">
          <form className="grid gap-6" onSubmit={(e) => { e.preventDefault(); void build(); }}>
            <div className="flex items-center justify-between"><span className={label}>People</span><Stepper value={f.people} onChange={(people) => patch({ people })} min={1} max={10} label="people" /></div>
            <label className="grid gap-2"><span className={cn(label, "flex justify-between")}>Total budget<output className="tnum">₹{f.budget}</output></span><input type="range" min={100} max={3000} step={10} value={f.budget} onChange={(e) => patch({ budget: Number(e.target.value) })} className="slider" style={{ "--fill": `${((f.budget - 100) / 2900) * 100}%` } as React.CSSProperties} /></label>
            <fieldset><legend className={cn(label, "mb-2")}>Diet</legend><div className="flex flex-wrap gap-2">{(Object.keys(DIET_PREFS) as DietPref[]).map((d) => <Chip key={d} active={f.diet === d} onClick={() => patch({ diet: d })}>{DIET_PREFS[d]}</Chip>)}</div></fieldset>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5"><span className={label}>Spice</span><Select value={f.spice ?? ""} onChange={(e) => patch({ spice: e.target.value === "" ? null : Number(e.target.value) })}><option value="">Any</option>{SPICE.map((s, i) => <option key={s} value={i}>{s}</option>)}</Select></label>
              <label className="grid gap-1.5"><span className={label}>Arrives within</span><Select value={f.maxMinutes ?? ""} onChange={(e) => patch({ maxMinutes: e.target.value === "" ? null : Number(e.target.value) })}><option value="">Any time</option><option value="30">30 min</option><option value="40">40 min</option><option value="50">50 min</option></Select></label>
            </div>
            <fieldset><legend className={cn(label, "mb-2")}>Looking for</legend><div className="flex flex-wrap gap-2">{(Object.keys(TAGS) as Tag[]).map((t) => <Chip key={t} active={f.tags.includes(t)} onClick={() => patch({ tags: flip(f.tags, t) })}>{TAGS[t]}</Chip>)}</div></fieldset>
            <details><summary className={label}>Cuisines{f.cuisines.length > 0 && ` (${f.cuisines.length})`}</summary><div className="mt-3 flex flex-wrap gap-2">{CUISINES.map((c) => <Chip key={c} active={f.cuisines.includes(c)} onClick={() => patch({ cuisines: flip(f.cuisines, c) })}>{c}</Chip>)}</div></details>
            <details open={f.avoidAllergens.length > 0}><summary className={label}>Avoid allergens{f.avoidAllergens.length > 0 && ` (${f.avoidAllergens.length})`}</summary><div className="mt-3 flex flex-wrap gap-2">{ALLERGENS.map((a) => <Chip key={a} active={f.avoidAllergens.includes(a)} onClick={() => patch({ avoidAllergens: flip(f.avoidAllergens, a) })} className="capitalize">{a}</Chip>)}</div><p className="mt-2 text-sm text-muted">Uses the allergens each restaurant declares.</p></details>
            <Button type="submit" size="lg" loading={state === "busy"}><Wand2 aria-hidden />Build my meal</Button>
          </form>
        </Card>
        <div ref={results} className="min-w-0 scroll-mt-20" aria-live="polite" aria-busy={state === "busy"}>
          {state === "busy" ? <div className="grid gap-4"><Skeleton className="h-6 w-64" /><Skeleton className="h-96" /></div>
            : state !== "idle" ? <p role="alert" className="rounded-2xl bg-red-soft p-5 text-red">{state}</p>
            : !plan ? <EmptyState icon={ChefHat} title="Your meal will appear here">Set a budget and press Build my meal.</EmptyState>
            : !best ? <EmptyState icon={ChefHat} title="No complete meal fits that">{plan.nearMiss ? <><p>The least it would take is <strong className="tnum text-ink">{rupees(plan.nearMiss.total)}</strong>, from {plan.nearMiss.restaurant}, with delivery and tax.</p><Button className="mt-4" onClick={() => { const next = { ...f, budget: Math.ceil(plan.nearMiss!.total / 100) }; setF(next); void build(next); }}>Use {rupees(plan.nearMiss.total)}</Button></> : "Loosen one of your limits, such as delivery time or cuisine."}</EmptyState>
            : (
              <div className="grid gap-5">
                <p className="text-muted">Compared {plural(plan.considered, "suitable dish", "suitable dishes")} from {plural(plan.kitchens, "open kitchen")}.</p>
                {plan.notes.map((n) => <p key={n} className="rounded-2xl bg-amber-soft px-4 py-2.5 text-sm text-amber-ink">{n}</p>)}
                <BundleCard key={best.restaurant.id + best.totals.total} bundle={best} source="builder" best />
                {others.length > 0 && <><h2 className="display mt-3 text-2xl">Other good options</h2><div className="grid gap-4 md:grid-cols-2">{others.map((b) => <BundleCard key={b.restaurant.id + b.totals.total} bundle={b} source="builder" compact />)}</div></>}
                <details className="rounded-2xl border border-line p-4 text-sm"><summary className="font-semibold">How it chooses</summary><p className="mt-2 text-muted">Diet, allergens, budget, stock and delivery time are hard limits and are never relaxed. Within them, each dish is scored on how well it fits your request, your saved tastes and past orders, how well it sells at this hour and the kitchen’s rating. The builder then searches for the combination that feeds everyone, adds variety and uses the budget well. No AI model is involved, so the same inputs give the same meal. Labels such as “high protein” come from restaurants and are not measured nutrition.</p></details>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}

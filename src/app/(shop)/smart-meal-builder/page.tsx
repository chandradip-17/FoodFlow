import type { Metadata } from "next";
import { MealBuilder } from "@/components/shop/meal-builder";
import { getUser } from "@/server/auth/session";
import { getProfile } from "@/server/services/account";

export const metadata: Metadata = { title: "Smart Meal Builder" };
export default async function Page({ searchParams }: { searchParams: Promise<{ people?: string; budget?: string }> }) {
  const [p, user] = [await searchParams, await getUser("customer")];
  const profile = user ? await getProfile(user.id) : null;
  const between = (v: string | undefined, min: number, max: number, fallback: number) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : fallback; };
  return <MealBuilder run={Boolean(p.people || p.budget)} initial={{ people: between(p.people, 1, 10, 2), budget: between(p.budget, 50, 10000, 500), diet: profile?.diet ?? "any", avoidAllergens: profile?.avoidAllergens ?? [] }} />;
}

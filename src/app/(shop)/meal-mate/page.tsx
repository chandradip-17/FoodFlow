import type { Metadata } from "next";
import { MealMatePage } from "@/components/shop/mealmate-page";
export const metadata: Metadata = { title: "MealMate" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) { return <MealMatePage prompt={(await searchParams).q?.slice(0, 400)} />; }

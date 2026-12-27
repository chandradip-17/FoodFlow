import type { Metadata } from "next";
import { SignupForm } from "@/components/auth";
export const metadata: Metadata = { title: "Create an account" };
export default async function Signup({ searchParams }: { searchParams: Promise<{ role?: string; next?: string }> }) {
  const { role, next } = await searchParams;
  return <SignupForm initialRole={role === "restaurant" || role === "delivery" ? role : "customer"} next={next ?? null} />;
}

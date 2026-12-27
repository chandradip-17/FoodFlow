import type { Metadata } from "next";
import { LoginForm } from "@/components/auth";
import { isDemo } from "@/server/env";
export const metadata: Metadata = { title: "Log in" };
export default async function Login({ searchParams }: { searchParams: Promise<{ role?: string; next?: string }> }) {
  const { role, next } = await searchParams;
  return <LoginForm demo={isDemo()} role={role ?? "customer"} next={next ?? null} />;
}

import type { Metadata } from "next";
import { ResetForm } from "@/components/auth";
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <ResetForm token={(await searchParams).token ?? ""} />; }

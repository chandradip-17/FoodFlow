import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ControlRoom } from "@/components/control-room";
import { isDemo } from "@/server/env";
import { mealmateEngine } from "@/server/services/meals";
export const metadata: Metadata = { title: "Demo control room", robots: { index: false } };
export const dynamic = "force-dynamic";
export default function Demo() { if (!isDemo()) notFound(); return <ControlRoom engine={mealmateEngine()} />; }

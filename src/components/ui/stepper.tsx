"use client";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

export function Stepper({ value, onChange, min = 0, max = 20, label, busy, className }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; busy?: boolean; className?: string }) {
  const btn = "grid size-9 place-items-center rounded-full transition-colors hover:bg-subtle disabled:opacity-35 [&_svg]:size-4";
  return (
    <div role="group" aria-label={`Quantity of ${label}`} className={cn("relative inline-flex h-10 items-center rounded-full border border-line bg-surface p-0.5", className)}>
      <button type="button" className={btn} aria-label={value - 1 === 0 && min === 0 ? `Remove ${label}` : `One less ${label}`} disabled={busy || value <= min} onClick={() => onChange(value - 1)}><Minus aria-hidden /></button>
      <span className="tnum min-w-6 text-center font-semibold" aria-live="polite">{value}</span>
      <button type="button" className={btn} aria-label={`One more ${label}`} disabled={busy || value >= max} onClick={() => onChange(value + 1)}><Plus aria-hidden /></button>
    </div>
  );
}

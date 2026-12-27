import Link from "next/link";
import { cn } from "@/lib/cn";

export const LogoMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
    <rect width="32" height="32" rx="10" className="fill-brand" />
    <path d="M7 15.5h18a9 9 0 0 1-18 0Z" className="fill-on-brand" />
    <path d="M11.5 11.5c0-2 2-2 2-4M17 11.5c0-2 2-2 2-4" fill="none" className="stroke-on-brand" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
export const Logo = ({ href = "/", suffix, className }: { href?: string; suffix?: string; className?: string }) => (
  <Link href={href} className={cn("inline-flex shrink-0 items-center gap-2.5 rounded-lg", className)} aria-label={`FoodFlow ${suffix ?? "home"}`}>
    <LogoMark />
    <span className="display text-xl">FoodFlow</span>
    {suffix && <span className="hidden text-sm font-medium text-muted sm:inline">{suffix}</span>}
  </Link>
);

import Link from "next/link";
import { Star, type LucideIcon } from "lucide-react";
import { DIETS, type Diet } from "@/lib/catalog";
import { STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/cn";
import { buttonStyles } from "./button";

export function Badge({ tone = "neutral", className, ...p }: React.ComponentProps<"span"> & { tone?: "neutral" | "brand" | "green" | "amber" | "red" }) {
  const tones = { neutral: "bg-subtle text-ink", brand: "bg-brand-soft text-brand-ink", green: "bg-green-soft text-green-ink", amber: "bg-amber-soft text-amber-ink", red: "bg-red-soft text-red" };
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.8rem] font-semibold [&_svg]:size-3.5", tones[tone], className)} {...p} />;
}
const STATUS_TONE: Record<OrderStatus, "neutral" | "brand" | "green" | "amber" | "red"> = { pending_payment: "amber", placed: "brand", confirmed: "amber", preparing: "amber", ready: "green", out_for_delivery: "green", delivered: "neutral", rejected: "red", cancelled: "red" };
export const StatusBadge = ({ status }: { status: OrderStatus }) => <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;

/** The square-and-dot mark printed on Indian food packaging. Shape differs as well as colour. */
export function DietMark({ diet, className }: { diet: Diet; className?: string }) {
  const color = diet === "veg" ? "text-green" : diet === "egg" ? "text-amber-ink" : "text-red";
  return (
    <svg viewBox="0 0 16 16" role="img" aria-label={DIETS[diet]} className={cn("size-4 shrink-0", color, className)}>
      <title>{DIETS[diet]}</title>
      <rect x="1" y="1" width="14" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {diet === "non_veg" ? <path d="M8 4.4 12 11.4H4Z" fill="currentColor" /> : <circle cx="8" cy="8" r="3.4" fill="currentColor" />}
    </svg>
  );
}
export const Rating = ({ value, count, className }: { value: number; count?: number; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 font-semibold", className)}>
    <Star className="size-4 fill-current text-green" aria-hidden />
    {count === 0 ? "New" : <><span className="tnum">{value.toFixed(1)}</span><span className="sr-only"> out of 5</span></>}
    {count ? <span className="font-normal text-muted">({count})</span> : null}
  </span>
);
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-pulse rounded-2xl bg-subtle", className)} />;

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-3 px-4 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-brand-soft text-brand-ink"><Icon className="size-7" aria-hidden /></span>
      <h2 className="display mt-2 text-2xl">{title}</h2>
      {children && <div className="text-muted">{children}</div>}
      {action && <Link href={action.href} className={cn(buttonStyles(), "mt-2")}>{action.label}</Link>}
    </div>
  );
}
export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  const cls = buttonStyles({ variant: "outline", size: "sm" });
  return (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4">
      {page > 1 ? <Link className={cls} href={href(page - 1)}>Previous</Link> : <span className={cn(cls, "opacity-40")}>Previous</span>}
      <span className="tnum text-sm text-muted">Page {page} of {pages}</span>
      {page < pages ? <Link className={cls} href={href(page + 1)}>Next</Link> : <span className={cn(cls, "opacity-40")}>Next</span>}
    </nav>
  );
}
export const Card = ({ className, ...p }: React.ComponentProps<"div">) => <div className={cn("rounded-card border border-line bg-surface", className)} {...p} />;

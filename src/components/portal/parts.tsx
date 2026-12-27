import Link from "next/link";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card } from "../ui/bits";

export const PageHead = ({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="min-w-0"><h1 className="display text-3xl md:text-4xl">{title}</h1>{intro && <p className="mt-1.5 max-w-2xl text-muted">{intro}</p>}</div>{children && <div className="flex flex-wrap items-center gap-2">{children}</div>}</div>
);
export const Panel = ({ title, note, action, className, children }: { title: string; note?: React.ReactNode; action?: React.ReactNode; className?: string; children: React.ReactNode }) => (
  <Card className={cn("min-w-0 p-5", className)}><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-semibold leading-snug">{title}</h2>{note && <p className="mt-0.5 text-sm text-muted">{note}</p>}</div>{action}</div>{children}</Card>
);
export function Delta({ now, before, period }: { now: number; before: number; period: string }) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct < 0 ? TrendingDown : TrendingUp;
  return <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium", pct < 0 ? "text-red" : "text-green-ink")}><Icon className="size-4" aria-hidden />{pct > 0 ? "+" : ""}{pct}% vs {period}</span>;
}
export const Stat = ({ label, value, children }: { label: string; value: React.ReactNode; children?: React.ReactNode }) => (
  <div className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="mt-0.5 text-2xl font-semibold">{value}</dd>{children && <dd className="mt-0.5">{children}</dd>}</div>
);
export const RangeTabs = ({ days, path }: { days: number; path: string }) => (
  <nav aria-label="Date range" className="flex rounded-full border border-line bg-surface p-1">{[7, 28].map((d) => <Link key={d} href={`${path}?days=${d}`} scroll={false} aria-current={days === d ? "page" : undefined} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", days === d ? "bg-ink text-bg" : "text-muted hover:text-ink")}>Last {d} days</Link>)}</nav>
);
export function Table({ head, children, caption, className }: { head: (string | { label: string; right?: boolean })[]; children: React.ReactNode; caption: string; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full min-w-max border-collapse text-left text-[0.95rem] [&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-3 [&_td:first-child]:pl-0 [&_td:last-child]:pr-0 [&_th:first-child]:pl-0 [&_th:last-child]:pr-0">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{head.map((h) => { const { label, right } = typeof h === "string" ? { label: h, right: false } : h; return <th key={label} scope="col" className={cn("px-3 pb-2.5 text-sm font-medium text-muted", right && "text-right")}>{label}</th>; })}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
/** Horizontal bars in plain HTML. Every value is printed, so no tooltip or table is needed. */
export function BarList({ rows, empty = "No sales in this period yet." }: { rows: { label: string; value: number; display: string; note?: string }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-muted">{empty}</p>;
  return <ul className="grid gap-3.5">{rows.map((r) => <li key={r.label}><div className="flex items-baseline justify-between gap-3 text-[0.95rem]"><span className="min-w-0 truncate">{r.label}{r.note && <span className="ml-2 text-sm text-muted">{r.note}</span>}</span><span className="tnum shrink-0 font-semibold">{r.display}</span></div><div aria-hidden className="mt-1.5 h-2 rounded-r bg-subtle"><div className="h-full rounded-r bg-(--chart-1)" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }} /></div></li>)}</ul>;
}
export function GreenScore({ score, parts, stats }: { score: number; parts: { label: string; points: number; max: number }[]; stats: { portions: number; grams: number; customers: number; simulated: number } }) {
  return (
    <div>
      <p className="flex items-baseline gap-2"><span className="text-4xl font-semibold text-green-ink">{score}</span><span className="text-muted">out of 100</span></p>
      <ul className="mt-4 grid gap-2.5">{parts.map((p) => <li key={p.label}><div className="flex justify-between gap-3 text-[0.95rem]"><span>{p.label}</span><span className="tnum text-muted">{p.points} / {p.max}</span></div><div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-green-soft"><div className="h-full rounded-full bg-green" style={{ width: `${(p.points / p.max) * 100}%` }} /></div></li>)}</ul>
      <p className="mt-4 border-t border-line pt-4"><strong className="font-semibold">{(stats.grams / 1000).toFixed(1)} kg</strong> of food kept out of the bin (estimate): {stats.portions} surplus portions bought by {stats.customers} {stats.customers === 1 ? "customer" : "customers"}.</p>
      <p className="mt-2 text-sm text-muted">Portions sold × the portion weight each restaurant entered. Carbon savings are not calculated, because we have no measured data for them.{stats.simulated > 0 && " Includes sample orders."}</p>
    </div>
  );
}

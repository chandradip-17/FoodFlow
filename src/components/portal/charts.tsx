"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { hourLabel, rupees, rupeesShort } from "@/lib/format";
import { Table } from "./parts";

type Unit = "rupees" | "orders";
type Point = { label: string; value: number };
const full = (u: Unit, v: number) => (u === "rupees" ? rupees(v) : `${v} ${v === 1 ? "order" : "orders"}`);
const tick = { fill: "var(--muted)", fontSize: 12 };
const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

function Tip({ active, payload, unit }: { active?: boolean; payload?: readonly { payload?: Point }[]; unit: Unit }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return <div className="rounded-xl border border-line bg-surface px-3 py-2 shadow-lift"><p className="font-semibold">{full(unit, p.value)}</p><p className="text-sm text-muted">{p.label}</p></div>;
}
const AsTable = ({ data, unit, column, title }: { data: Point[]; unit: Unit; column: string; title: string }) => (
  <details className="mt-3 text-sm"><summary className="w-fit font-medium text-muted underline underline-offset-4">View as table</summary><Table className="mt-3 max-h-72 overflow-y-auto" caption={title} head={[column, { label: unit === "rupees" ? "Amount" : "Orders", right: true }]}>{data.map((d) => <tr key={d.label}><td>{d.label}</td><td className="tnum text-right">{unit === "rupees" ? rupees(d.value) : d.value}</td></tr>)}</Table></details>
);

export function TrendChart({ days, title }: { days: { day: string; value: number }[]; title: string }) {
  const data = days.map((d) => ({ label: shortDay(d.day), value: d.value }));
  return (
    <figure>
      <div className="h-64" role="img" aria-label={`${title}. Open the table below for every value.`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: "var(--chart-grid)" }} minTickGap={28} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={52} tickFormatter={rupeesShort} />
            <Tooltip content={<Tip unit="rupees" />} cursor={{ stroke: "var(--muted)", strokeWidth: 1 }} />
            <Area type="linear" dataKey="value" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" fill="var(--chart-1)" fillOpacity={0.1} activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2, fill: "var(--chart-1)" }} animationDuration={500} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <AsTable data={data} unit="rupees" column="Day" title={title} />
    </figure>
  );
}
export function HourChart({ hours, title }: { hours: { hour: number; orders: number }[]; title: string }) {
  if (!hours.length) return <p className="text-muted">Not enough orders yet.</p>;
  const from = Math.min(...hours.map((h) => h.hour)), to = Math.max(...hours.map((h) => h.hour));
  const data = Array.from({ length: to - from + 1 }, (_, i) => ({ label: hourLabel(from + i), value: hours.find((h) => h.hour === from + i)?.orders ?? 0 }));
  return (
    <figure>
      <div className="h-60" role="img" aria-label={`${title}. Open the table below for every value.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: "var(--chart-grid)" }} minTickGap={12} />
            <YAxis tick={tick} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            <Tooltip content={<Tip unit="orders" />} cursor={{ fill: "var(--subtle)" }} />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={24} animationDuration={500} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <AsTable data={data} unit="orders" column="Hour" title={title} />
    </figure>
  );
}

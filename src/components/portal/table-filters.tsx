"use client";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useQuery } from "../shop/filters";
import { Input, Select } from "../ui/form";

export function TableFilters({ search, options }: { search: string; options?: { name: string; label: string; all: string; values: (readonly [string, string])[] } }) {
  const { params, set } = useQuery();
  const [q, setQ] = useState(params.get("q") ?? "");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => set({ q: q.trim() || null }), 250);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
      <div className="relative w-full sm:w-60"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><Input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} aria-label={search} placeholder={search} className="w-full pl-9" /></div>
      {options && <Select aria-label={options.label} className="w-52" value={params.get(options.name) ?? ""} onChange={(e) => set({ [options.name]: e.target.value })}><option value="">{options.all}</option>{options.values.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>}
    </div>
  );
}

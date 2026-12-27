"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { time } from "@/lib/format";
import { LIFECYCLE, STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/cn";

type Step = { status: OrderStatus; createdAt: Date | string; note?: string | null };
const DETAIL: Partial<Record<OrderStatus, string>> = { placed: "Waiting for the restaurant to accept", confirmed: "The kitchen has accepted your order", preparing: "Your food is being cooked", ready: "Packed and waiting for the rider", out_for_delivery: "Your rider is on the way", delivered: "Enjoy your meal" };

export function Timeline({ status, history }: { status: OrderStatus; history: Step[] }) {
  const stopped = status === "cancelled" || status === "rejected";
  const now = (LIFECYCLE as readonly OrderStatus[]).indexOf(status);
  const at = (s: OrderStatus) => history.find((h) => h.status === s);
  const steps = stopped ? [...LIFECYCLE.filter((s) => at(s)), status] : [...LIFECYCLE];
  return (
    <ol aria-label="Order progress">
      {steps.map((s, i) => {
        const done = stopped ? true : i <= now, current = stopped ? i === steps.length - 1 : i === now, last = i === steps.length - 1;
        const reached = at(s);
        return (
          <li key={s} aria-current={current ? "step" : undefined} className="relative flex gap-4 pb-7 last:pb-0">
            {!last && <span aria-hidden className="absolute bottom-0 left-[1.06rem] top-9 w-0.5 bg-line"><motion.span className="block size-full origin-top bg-green" initial={false} animate={{ scaleY: stopped || i < now ? 1 : 0 }} transition={{ duration: 0.6, ease: "easeOut" }} /></span>}
            <span className="relative grid size-9 shrink-0 place-items-center">
              {current && !last && !stopped && <motion.span aria-hidden className="absolute inset-0 rounded-full bg-green" animate={{ scale: [1, 1.7], opacity: [0.35, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }} />}
              <motion.span key={String(done)} initial={done ? { scale: 0.6 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }} className={cn("relative grid size-9 place-items-center rounded-full", stopped && last ? "bg-red text-on-night" : done ? "bg-green text-on-night" : "border-2 border-line bg-surface")}>
                {stopped && last ? <X className="size-4.5" strokeWidth={3} aria-hidden /> : done && <Check className="size-4.5" strokeWidth={3} aria-hidden />}
              </motion.span>
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex items-baseline justify-between gap-3"><p className={cn("font-semibold", !done && "font-normal text-muted")}>{STATUS_LABEL[s]}<span className="sr-only">{done ? ", done" : ", not yet"}</span></p>{reached && <time className="tnum shrink-0 text-sm text-muted">{time(reached.createdAt)}</time>}</div>
              {current && (DETAIL[s] || reached?.note) && <p className="text-sm text-muted">{stopped ? reached?.note : DETAIL[s]}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Eta({ at }: { at: Date | string }) {
  const target = new Date(at).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
  const left = now == null ? null : Math.ceil((target - now) / 60_000);
  return <><span className="tnum">{left == null ? time(at) : left > 1 ? `${left} minutes` : "Any minute now"}</span>{left != null && left > 1 && <span className="mt-1 block font-sans text-base text-muted">Expected by {time(at)}</span>}</>;
}
export function PlacedBanner({ code, restaurant }: { code: string; restaurant: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} role="status" className="mb-6 flex items-center gap-4 rounded-card bg-green-soft p-5 text-green-ink">
      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.15 }} className="grid size-12 shrink-0 place-items-center rounded-full bg-green text-on-night"><Check className="size-6" strokeWidth={3} aria-hidden /></motion.span>
      <div><p className="text-lg font-semibold">Order {code} is placed</p><p>We have sent it to {restaurant}. This page updates by itself.</p></div>
    </motion.div>
  );
}

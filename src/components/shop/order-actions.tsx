"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FastForward, RotateCcw, Star } from "lucide-react";
import { toast } from "sonner";
import { api, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button } from "../ui/button";
import { Textarea } from "../ui/form";
import { PayPanel } from "./payment";
import { useShop } from "./provider";

/** Runs a request, then re-renders the page from the server. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); router.refresh(); return true; } catch (e) { toast.error(messageOf(e)); return false; } finally { setBusy(false); }
  };
  return { busy, run };
}
export function ReorderButton({ orderId, size = "sm" }: { orderId: string; size?: "sm" | "md" }) {
  const { reorder, busy } = useShop();
  return <Button variant={size === "sm" ? "soft" : "primary"} size={size} disabled={busy} onClick={() => reorder(orderId)}><RotateCcw aria-hidden />Reorder</Button>;
}
export function CancelButton({ orderId }: { orderId: string }) {
  const { busy, run } = useAction();
  const [sure, setSure] = useState(false);
  if (!sure) return <Button variant="ghost" size="sm" className="text-red" onClick={() => setSure(true)}>Cancel order</Button>;
  return <span className="flex items-center gap-2"><Button variant="danger" size="sm" loading={busy} onClick={() => run(() => api(`/orders/${orderId}`, "DELETE"), "Order cancelled")}>Yes, cancel it</Button><Button variant="ghost" size="sm" onClick={() => setSure(false)}>Keep it</Button></span>;
}
export function AdvanceButton({ orderId }: { orderId: string }) {
  const { busy, run } = useAction();
  return <Button variant="outline" size="sm" loading={busy} onClick={() => run(() => api(`/demo/orders/${orderId}/advance`, "POST", {}))}>{!busy && <FastForward aria-hidden />}Play the next step</Button>;
}
export function PayNow({ orderId, razorpayKey }: { orderId: string; razorpayKey: string | null }) {
  const router = useRouter();
  return <PayPanel orderId={orderId} razorpayKey={razorpayKey} onPaid={() => { router.push(`/track/${orderId}?placed=1`); router.refresh(); }} />;
}
export function ReviewForm({ orderId, restaurant }: { orderId: string; restaurant: string }) {
  const { busy, run } = useAction();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(() => api(`/orders/${orderId}/review`, "POST", { rating, comment }), "Thanks for your review"); }}>
      <fieldset><legend className="font-semibold">How was {restaurant}?</legend>
        <div className="mt-2 flex">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="cursor-pointer rounded-lg p-1 has-focus-visible:outline-2 has-focus-visible:outline-brand-ink"><input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" /><span className="sr-only">{n} out of 5</span><Star aria-hidden className={cn("size-8 transition-transform hover:scale-110", n <= rating ? "fill-green text-green" : "text-muted")} /></label>)}</div>
      </fieldset>
      <label className="grid gap-1.5 text-sm font-semibold">Anything to add? (optional)<Textarea className="font-normal" value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} /></label>
      <Button type="submit" className="justify-self-start" loading={busy} disabled={!rating}>Post review</Button>
    </form>
  );
}

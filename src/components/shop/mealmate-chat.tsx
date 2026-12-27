"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, RotateCcw } from "lucide-react";
import type { ChatMessage } from "@/server/services/meals";
import { api, messageOf } from "@/lib/api";
import { EXAMPLE_PROMPTS } from "@/lib/demo";
import { cn } from "@/lib/cn";
import { Skeleton } from "../ui/bits";
import { Button } from "../ui/button";
import { BundleCard } from "./bundle-card";
import { MealMateAvatar } from "./mealmate-avatar";
import { useShop } from "./provider";

export function MealMateChat({ prompt, className, wide }: { prompt?: string; className?: string; wide?: boolean }) {
  const { user, engine } = useShop();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; retry: string } | null>(null);
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const send = async (text: string) => {
    const message = text.trim();
    if (message.length < 2 || pending) return;
    setDraft(""); setError(null); setPending(message);
    try {
      const { messages: fresh } = await api<{ messages: ChatMessage[] }>("/mealmate", "POST", { message });
      setMessages((m) => [...(m ?? []), ...fresh]);
    } catch (e) { setError({ text: messageOf(e), retry: message }); } finally { setPending(null); }
  };
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api<{ messages: ChatMessage[] }>("/mealmate").then((r) => setMessages(r.messages)).catch(() => setMessages([])).finally(() => { if (prompt) void send(prompt); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const last = end.current?.previousElementSibling;
    if (pending || messages?.length) (pending ? end.current : last)?.scrollIntoView({ block: pending ? "end" : "start", behavior: "smooth" });
  }, [messages, pending]);

  const empty = messages?.length === 0 && !pending;
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-5" role="log" aria-label="Conversation with MealMate" aria-busy={Boolean(pending)}>
        {messages === null && <div className="grid gap-3"><Skeleton className="h-12 w-3/5 justify-self-end" /><Skeleton className="h-40" /></div>}
        {empty && (
          <div className={cn("grid justify-items-start gap-3", wide && "mx-auto max-w-2xl")}>
            <MealMateAvatar className="size-16" />
            <h2 className="display mt-1 text-2xl">What are you in the mood for{user ? `, ${user.name.split(" ")[0]}` : ""}?</h2>
            <p className="text-muted">Tell me a budget, a diet, how many people, or just a craving. I only suggest dishes that are on a menu and in stock right now.</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.filter((p) => user || !p.includes("last order")).map((p) => <li key={p}><button type="button" onClick={() => send(p)} className="rounded-2xl border border-line bg-surface px-4 py-2.5 text-left text-[0.95rem] transition-colors hover:border-brand hover:bg-brand-soft">{p}</button></li>)}
            </ul>
          </div>
        )}
        <div className={cn("grid gap-5", wide && "mx-auto max-w-2xl")}>
          <AnimatePresence initial={false}>
            {messages?.map((m) => (
              <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="min-w-0 scroll-mt-4">
                {m.role === "user" ? <Mine text={m.content} /> : <Reply m={m} wide={wide} onAsk={send} />}
              </motion.div>
            ))}
          </AnimatePresence>
          {pending && <><Mine text={pending} /><div role="status" className="flex items-center gap-3 text-muted"><MealMateAvatar thinking />Checking menus, stock and prices</div></>}
          {error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-red-soft p-4 text-red"><span className="flex-1">{error.text}</span><Button size="sm" variant="outline" onClick={() => send(error.retry)}><RotateCcw aria-hidden />Try again</Button></div>}
        </div>
        <div ref={end} />
      </div>
      <div className="border-t border-line bg-surface p-3 sm:px-5">
        <form className={cn("flex items-end gap-2", wide && "mx-auto max-w-2xl")} onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
          <textarea rows={1} value={draft} maxLength={400} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(draft); } }} aria-label="Message MealMate" placeholder="Dinner for two, vegetarian, under ₹500" className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-line bg-bg px-4 py-2.5 placeholder:text-muted" />
          <Button type="submit" size="icon" aria-label="Send" loading={Boolean(pending)} disabled={draft.trim().length < 2}>{!pending && <ArrowUp aria-hidden />}</Button>
        </form>
        <p className={cn("mt-2 text-xs text-muted", wide && "mx-auto max-w-2xl")}>{engine === "ai" ? "Understands you with an AI model. Dishes, prices and stock always come from live menus." : "Running on built-in rules, no AI service connected. Dishes, prices and stock come from live menus."}</p>
      </div>
    </div>
  );
}
const Mine = ({ text }: { text: string }) => <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-ink px-4 py-2.5 text-bg"><span className="sr-only">You: </span>{text}</p>;

function Reply({ m, wide, onAsk }: { m: ChatMessage; wide?: boolean; onAsk: (t: string) => void }) {
  const plan = m.payload?.plan;
  const [best, ...others] = plan?.bundles ?? [];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex gap-3"><MealMateAvatar className="size-9" /><p className="min-w-0 pt-1"><span className="sr-only">MealMate: </span>{m.content}</p></div>
      {m.payload && m.payload.understood.length > 0 && <div className="text-sm"><span className="text-muted">What I understood: </span>{m.payload.understood.join(", ").toLowerCase()}</div>}
      {plan?.notes.map((n) => <p key={n} className="rounded-2xl bg-amber-soft px-4 py-2.5 text-sm text-amber-ink">{n}</p>)}
      {best && <BundleCard bundle={best} source="mealmate" best />}
      {others.length > 0 && <div className={cn("grid gap-3", wide && "sm:grid-cols-2")}>{others.map((b) => <BundleCard key={b.restaurant.id + b.totals.total} bundle={b} source="mealmate" compact />)}</div>}
      {best ? <div className="flex flex-wrap gap-2">{["Make it cheaper", "Make it spicier"].map((p) => <Button key={p} size="sm" variant="outline" onClick={() => onAsk(p)}>{p}</Button>)}</div>
        : plan?.nearMiss && <Button size="sm" variant="outline" className="justify-self-start" onClick={() => onAsk(`Raise the budget to ₹${Math.ceil(plan.nearMiss!.total / 100)}`)}>Raise it to ₹{Math.ceil(plan.nearMiss.total / 100)}</Button>}
    </div>
  );
}

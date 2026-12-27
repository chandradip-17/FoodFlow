"use client";
import { useState } from "react";
import { Columns3, ExternalLink, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { api, messageOf } from "@/lib/api";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, EXAMPLE_PROMPTS, ROLES, type Role } from "@/lib/demo";
import { useDemoLogin } from "./auth";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";

const PANES: { role: Role; title: string; src: string }[] = [
  { role: "customer", title: "Customer", src: "/" },
  { role: "restaurant", title: "Restaurant", src: "/partner/orders" },
  { role: "delivery", title: "Rider", src: "/delivery/assignments" },
];
/** Demo mode only. Three portals side by side, each with its own session, all live. */
export function ControlRoom({ engine }: { engine: "ai" | "rules" }) {
  const { busy, enter } = useDemoLogin();
  const [split, setSplit] = useState(false);
  const [working, setWorking] = useState<"split" | "reset" | null>(null);
  const [round, setRound] = useState(0);
  const openSplit = async () => {
    setWorking("split");
    try { for (const p of PANES) await api("/demo/login", "POST", { role: p.role }); setSplit(true); setRound((r) => r + 1); } catch (e) { toast.error(messageOf(e)); }
    setWorking(null);
  };
  const reset = async () => {
    setWorking("reset");
    try { await api("/demo/reset", "POST", {}); if (split) await openSplit(); toast.success("Demo data is back to the start"); } catch (e) { toast.error(messageOf(e)); }
    setWorking(null);
  };
  const resetButton = <Button variant="outline" size="sm" loading={working === "reset"} disabled={Boolean(working)} onClick={reset}>{working !== "reset" && <RotateCcw aria-hidden />}Reset demo data</Button>;
  if (split) {
    return (
      <main id="main" className="flex h-dvh flex-col">
        <div className="flex items-center gap-3 border-b border-line px-4 py-2"><Logo href="/demo" suffix="Control room" /><span className="ml-auto flex items-center gap-2">{resetButton}<Button variant="ghost" size="sm" onClick={() => setSplit(false)}>Close split view</Button></span></div>
        <div className="grid min-h-0 flex-1 snap-x auto-cols-[85vw] grid-flow-col grid-cols-none gap-px overflow-x-auto bg-line lg:auto-cols-fr">
          {PANES.map((p) => <section key={p.role} aria-label={p.title} className="flex min-w-0 snap-start flex-col bg-bg"><h2 className="flex items-center justify-between bg-subtle px-4 py-1.5 text-sm font-semibold">{p.title}<a href={p.src} target="_blank" rel="noreferrer" aria-label={`Open ${p.title} in a new tab`} className="rounded p-1 hover:bg-bg"><ExternalLink className="size-4" aria-hidden /></a></h2><iframe key={round} src={p.src} title={`${p.title} portal`} className="min-h-0 w-full flex-1" /></section>)}
        </div>
      </main>
    );
  }
  return (
    <main id="main" className="wrap max-w-5xl pb-20 pt-5">
      <div className="flex items-center justify-between"><Logo /><ThemeToggle /></div>
      <h1 className="display mt-12 text-4xl md:text-6xl">Control room</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">One order, three people, live. Open the customer, restaurant and rider next to each other, or step into any portal alone.</p>
      <div className="mt-6 flex flex-wrap items-center gap-2"><Button size="lg" loading={working === "split"} disabled={Boolean(working)} onClick={openSplit}>{working !== "split" && <Columns3 aria-hidden />}Open split view</Button>{resetButton}</div>
      <h2 className="display mt-14 text-2xl">Demo accounts</h2>
      <p className="mt-1 text-muted">Password for all four: <code className="rounded bg-subtle px-1.5 py-0.5 text-ink">{DEMO_PASSWORD}</code>. Each portal keeps its own session, so you can be signed in to all of them.</p>
      <ul className="mt-5 grid gap-x-10 sm:grid-cols-2">{ROLES.map((r) => <li key={r} className="flex items-center justify-between gap-4 border-t border-line py-5"><div className="min-w-0"><h3 className="font-semibold">{DEMO_ACCOUNTS[r].label}</h3><p className="text-sm text-muted">{DEMO_ACCOUNTS[r].blurb}</p><p className="mt-1 truncate text-sm">{DEMO_ACCOUNTS[r].email}</p></div><Button variant="dark" size="sm" loading={busy === r} disabled={Boolean(busy)} onClick={() => enter(r)}>Enter</Button></li>)}</ul>
      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <section><h2 className="display text-2xl">Prompts to try</h2><ul className="mt-3 grid gap-2">{EXAMPLE_PROMPTS.map((p) => <li key={p}><a href={`/meal-mate?q=${encodeURIComponent(p)}`} className="underline decoration-line underline-offset-4 hover:decoration-ink">{p}</a></li>)}</ul></section>
        <section><h2 className="display text-2xl">What is simulated</h2><ul className="mt-3 grid list-disc gap-2 pl-5 text-muted"><li>Payments. You choose approve or decline. No gateway is contacted.</li><li>Rider movement on the map, sped up to about a minute.</li><li>Past orders, reviews and ratings. They are generated sample data.</li><li>{engine === "ai" ? "Nothing in MealMate. An AI model is connected." : "Nothing in MealMate, but it is using built-in rules because no AI key is set."}</li></ul><p className="mt-4 flex items-start gap-2 text-sm text-muted"><RefreshCw className="mt-0.5 size-4 shrink-0" aria-hidden />Carts, stock, pricing, order status and live updates are real and go through the same code as production.</p></section>
      </div>
    </main>
  );
}

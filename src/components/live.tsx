"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import type { LiveEvent } from "@/server/events";
import type { Role } from "@/lib/demo";

/**
 * Keeps a signed-in screen in step with the server. Hidden tabs disconnect, because browsers allow
 * only six connections per site, and catch up the moment they are looked at again.
 */
export function Live({ role, onNew }: { role: Role; onNew?: boolean }) {
  const router = useRouter();
  const missed = useRef(false);
  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => router.refresh(), 120); };
    const connect = () => {
      if (source || document.hidden) return;
      source = new EventSource(`/api/events?as=${role}`);
      source.addEventListener("ready", () => { if (missed.current) refresh(); missed.current = false; });
      source.onerror = () => { missed.current = true; };
      source.onmessage = (m) => {
        const e = JSON.parse(m.data) as LiveEvent;
        if (e.type === "notification" && e.title) {
          toast(e.title, { description: e.body, id: `${e.title}` });
          if (onNew && e.title.startsWith("New")) chime();
        }
        refresh();
      };
    };
    const onVisibility = () => { if (document.hidden) { source?.close(); source = null; missed.current = true; } else connect(); };
    connect();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { document.removeEventListener("visibilitychange", onVisibility); source?.close(); clearTimeout(timer); };
  }, [role, router, onNew]);
  return null;
}
/** Two soft notes. Browsers stay silent until the user has interacted with the page, which is fine. */
function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((f, i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * 0.16;
      osc.frequency.value = f; gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.4);
    });
    setTimeout(() => ctx.close(), 900);
  } catch { /* sound is optional */ }
}

"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LMap, Marker } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { pointAlong, simulatedRoute, type Point } from "@/lib/geo";
import { cn } from "@/lib/cn";

/** The simulated trip is sped up so a demo can watch all of it. Times shown to customers stay real. */
export const SIMULATED_TRIP_MS = 60_000;
const LIVE_FOR_MS = 120_000;
export type Trip = { pickedUpAt: string | Date; delivered: boolean; live?: { lat: number; lng: number; at: string | Date } | null };

const ICONS = {
  shop: '<path d="M3 9 4.5 4h15L21 9M4 9v11h16V9M9 20v-6h6v6"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
  home: '<path d="m3 11 9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>',
  bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M15 5h2l2 9M5.5 17 9 9h6l-3 8H9"/>',
};
const pin = (icon: keyof typeof ICONS, cls: string) => `<span class="grid size-10 place-items-center rounded-full border-2 border-surface shadow-lift ${cls}"><svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[icon]}</svg></span>`;

export function RouteMap({ from, to, fromLabel, toLabel, trip, className }: { from: Point; to: Point; fromLabel: string; toLabel: string; trip?: Trip | null; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const [ready, setReady] = useState(false);
  const key = [from.lat, from.lng, to.lat, to.lng].join();

  useEffect(() => {
    let gone = false;
    void import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return;
      const m = L.map(box.current, { scrollWheelZoom: false, zoomControl: false, attributionControl: true });
      map.current = m;
      L.control.zoom({ position: "bottomright" }).addTo(m);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
      const css = getComputedStyle(document.documentElement);
      const path = simulatedRoute(from, to).map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(path, { color: css.getPropertyValue("--surface"), weight: 9, opacity: 0.9 }).addTo(m);
      L.polyline(path, { color: css.getPropertyValue("--brand"), weight: 4, lineCap: "round" }).addTo(m);
      const icon = (html: string) => L.divIcon({ html, className: "", iconSize: [40, 40], iconAnchor: [20, 20] });
      L.marker([from.lat, from.lng], { icon: icon(pin("shop", "bg-ink text-bg")), alt: fromLabel, keyboard: false }).addTo(m);
      L.marker([to.lat, to.lng], { icon: icon(pin("home", "bg-green text-on-night")), alt: toLabel, keyboard: false }).addTo(m);
      m.fitBounds(L.latLngBounds(path), { padding: [48, 48], maxZoom: 15 });
      setReady(true);
    });
    return () => { gone = true; map.current?.remove(); map.current = null; setReady(false); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const picked = trip ? new Date(trip.pickedUpAt).getTime() : null;
  const live = trip?.live && Date.now() - new Date(trip.live.at).getTime() < LIVE_FOR_MS ? trip.live : null;
  useEffect(() => {
    if (!ready || !map.current || picked == null) return;
    let marker: Marker | undefined, timer: ReturnType<typeof setInterval> | undefined, gone = false;
    const route = simulatedRoute(from, to);
    void import("leaflet").then(({ default: L }) => {
      if (gone || !map.current) return;
      // Waits just short of the door until the rider really marks it delivered.
      const at = () => (live ?? pointAlong(route, trip!.delivered ? 1 : Math.min(0.94, (Date.now() - picked) / SIMULATED_TRIP_MS)));
      marker = L.marker([at().lat, at().lng], { icon: L.divIcon({ html: pin("bike", "bg-brand text-on-brand"), className: "", iconSize: [40, 40], iconAnchor: [20, 20] }), alt: "Rider", zIndexOffset: 500, keyboard: false }).addTo(map.current);
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      timer = setInterval(() => { const p = at(); marker!.setLatLng([p.lat, p.lng]); }, calm ? 4000 : 120);
    });
    return () => { gone = true; clearInterval(timer); marker?.remove(); };
  }, [ready, picked, trip?.delivered, live?.lat, live?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className={cn("relative isolate overflow-hidden rounded-card border border-line", className)}><div ref={box} role="img" aria-label={`Map from ${fromLabel} to ${toLabel}`} className="size-full" /></div>;
}

export type Point = { lat: number; lng: number };

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;
export function crowKm(a: Point, b: Point) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** Road distance estimate: straight line × 1.3. */
export const roadKm = (a: Point, b: Point) => crowKm(a, b) * 1.3;
export const MAX_DELIVERY_KM = 14;
/** City riding at 22 km/h, plus 4 minutes for pickup and the doorstep. */
export const travelMinutes = (km: number) => Math.round((km / 22) * 60) + 4;

/**
 * Street-like zigzag between two points for the *simulated* rider. Deterministic, so the
 * customer and rider screens draw the same line without sharing any state.
 */
export function simulatedRoute(from: Point, to: Point): Point[] {
  const steps = [[0, 0], [0.18, 0.02], [0.22, 0.3], [0.5, 0.34], [0.54, 0.62], [0.8, 0.68], [0.84, 0.97], [1, 1]];
  return steps.map(([x, y]) => ({ lat: from.lat + (to.lat - from.lat) * y, lng: from.lng + (to.lng - from.lng) * x }));
}
export function pointAlong(route: Point[], progress: number): Point {
  const p = Math.min(1, Math.max(0, progress));
  const legs = route.slice(1).map((pt, i) => crowKm(route[i], pt));
  let left = p * legs.reduce((a, b) => a + b, 0);
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i] || i === legs.length - 1) {
      const f = legs[i] ? Math.min(1, left / legs[i]) : 0;
      return { lat: route[i].lat + (route[i + 1].lat - route[i].lat) * f, lng: route[i].lng + (route[i + 1].lng - route[i].lng) * f };
    }
    left -= legs[i];
  }
  return route[route.length - 1];
}

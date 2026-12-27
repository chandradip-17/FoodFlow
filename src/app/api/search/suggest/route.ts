import { route } from "@/server/http";
import { suggest } from "@/server/services/catalog";

export const GET = route(async (req) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 60).trim();
  return q.length < 2 ? { restaurants: [], dishes: [] } : suggest(q);
});

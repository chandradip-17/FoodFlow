import { route } from "@/server/http";
import { parseFilters } from "@/lib/filters";
import { listRestaurants } from "@/server/services/catalog";
import { getLocation } from "@/server/services/location";

export const GET = route(async (req) => listRestaurants(parseFilters(Object.fromEntries(req.nextUrl.searchParams)), await getLocation()));

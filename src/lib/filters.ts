import { z } from "zod";
import type { RestaurantFilters } from "@/server/services/catalog";

const flag = z.literal("1").transform(() => true).optional().catch(undefined);
const schema = z.object({
  q: z.string().trim().max(60).optional().catch(undefined), category: z.string().max(20).optional().catch(undefined), diet: z.enum(["veg", "non_veg", "vegan"]).optional().catch(undefined),
  price: z.coerce.number().int().min(1).max(3).optional().catch(undefined), rating: z.coerce.number().min(1).max(5).optional().catch(undefined), maxMinutes: z.coerce.number().int().min(10).max(120).optional().catch(undefined),
  surplus: flag, free: flag, sort: z.enum(["popular", "rating", "price", "time"]).optional().catch(undefined), page: z.coerce.number().int().min(1).optional().catch(undefined),
});
/** Bad query values are dropped rather than breaking the page. */
export const parseFilters = (params: Record<string, string | string[] | undefined>): RestaurantFilters => schema.parse(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));

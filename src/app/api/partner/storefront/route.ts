import { body, route } from "@/server/http";
import { requireRestaurant, updateStorefront } from "@/server/services/partner";
import { storefrontSchema } from "@/lib/schemas";

export const PATCH = route(async (req) => updateStorefront((await requireRestaurant()).restaurant.id, await body(req, storefrontSchema)));

import { body, route } from "@/server/http";
import { createSurplus, requireRestaurant } from "@/server/services/partner";
import { surplusSchema } from "@/lib/schemas";

export const POST = route(async (req) => createSurplus((await requireRestaurant()).restaurant.id, await body(req, surplusSchema)));

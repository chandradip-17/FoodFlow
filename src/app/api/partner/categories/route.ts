import { body, route } from "@/server/http";
import { addCategory, requireRestaurant } from "@/server/services/partner";
import { categorySchema } from "@/lib/schemas";

export const POST = route(async (req) => addCategory((await requireRestaurant()).restaurant.id, (await body(req, categorySchema)).name));

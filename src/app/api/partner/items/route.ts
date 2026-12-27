import { body, route } from "@/server/http";
import { requireRestaurant, saveItem } from "@/server/services/partner";
import { menuItemSchema } from "@/lib/schemas";

export const POST = route(async (req) => saveItem((await requireRestaurant()).restaurant.id, await body(req, menuItemSchema)));

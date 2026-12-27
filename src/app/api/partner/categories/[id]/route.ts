import { z } from "zod";
import { body, route } from "@/server/http";
import { removeCategory, renameCategory, requireRestaurant } from "@/server/services/partner";
import { categorySchema } from "@/lib/schemas";

export const PATCH = route(async (req, { id }) => renameCategory((await requireRestaurant()).restaurant.id, z.uuid().parse(id), (await body(req, categorySchema)).name));
export const DELETE = route(async (_req, { id }) => removeCategory((await requireRestaurant()).restaurant.id, z.uuid().parse(id)));

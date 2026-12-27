import { z } from "zod";
import { body, route } from "@/server/http";
import { archiveItem, patchItem, requireRestaurant, saveItem } from "@/server/services/partner";
import { itemPatchSchema, menuItemSchema } from "@/lib/schemas";

const uuid = z.uuid();
export const PUT = route(async (req, { id }) => saveItem((await requireRestaurant()).restaurant.id, await body(req, menuItemSchema), uuid.parse(id)));
export const PATCH = route(async (req, { id }) => patchItem((await requireRestaurant()).restaurant.id, uuid.parse(id), await body(req, itemPatchSchema)));
export const DELETE = route(async (_req, { id }) => archiveItem((await requireRestaurant()).restaurant.id, uuid.parse(id)));

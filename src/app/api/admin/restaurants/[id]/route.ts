import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { updateRestaurant } from "@/server/services/admin";
import { adminRestaurantSchema } from "@/lib/schemas";

export const PATCH = route(async (req, { id }) => {
  await requireUser("admin");
  await updateRestaurant(z.uuid().parse(id), await body(req, adminRestaurantSchema));
});

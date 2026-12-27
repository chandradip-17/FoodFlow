import { z } from "zod";
import { route } from "@/server/http";
import { endSurplus, requireRestaurant } from "@/server/services/partner";

export const DELETE = route(async (_req, { id }) => endSurplus((await requireRestaurant()).restaurant.id, z.uuid().parse(id)));

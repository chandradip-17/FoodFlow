import { route } from "@/server/http";
import { getRestaurantPage } from "@/server/services/catalog";
import { getLocation } from "@/server/services/location";

export const GET = route(async (_req, { id }) => getRestaurantPage(id, await getLocation()));

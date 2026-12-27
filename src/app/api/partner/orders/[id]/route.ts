import { body, route } from "@/server/http";
import { requireRestaurant } from "@/server/services/partner";
import { transition } from "@/server/services/orders";
import { transitionSchema } from "@/lib/schemas";

export const PATCH = route(async (req, { id }) => {
  const { user } = await requireRestaurant();
  const { status, ...extra } = await body(req, transitionSchema);
  await transition(id, status, { id: user.id, role: "restaurant" }, extra);
});

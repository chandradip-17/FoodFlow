import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { transition } from "@/server/services/orders";
import { transitionSchema } from "@/lib/schemas";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("delivery");
  const { status } = await body(req, transitionSchema);
  await transition(id, status, { id: user.id, role: "delivery" });
});

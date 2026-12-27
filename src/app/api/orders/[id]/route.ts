import { route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { getOrder, transition } from "@/server/services/orders";

export const GET = route(async (_req, { id }) => {
  const user = await requireUser("customer");
  return getOrder(id, { role: "customer", id: user.id });
});
/** Customer cancellation: only before the restaurant confirms. */
export const DELETE = route(async (_req, { id }) => {
  const user = await requireUser("customer");
  await transition(id, "cancelled", { id: user.id, role: "customer" }, { note: "Cancelled by customer" });
});

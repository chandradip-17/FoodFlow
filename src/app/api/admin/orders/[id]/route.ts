import { route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { transition } from "@/server/services/orders";

export const DELETE = route(async (_req, { id }) => {
  const admin = await requireUser("admin");
  await transition(id, "cancelled", { id: admin.id, role: "admin" }, { note: "Cancelled by FoodFlow support" });
});

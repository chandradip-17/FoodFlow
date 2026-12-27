import { route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { advanceOrder, requireDemo } from "@/server/services/demo";

export const POST = route(async (_req, { id }) => {
  requireDemo();
  const user = await requireUser("customer");
  await advanceOrder(id, user.id);
});

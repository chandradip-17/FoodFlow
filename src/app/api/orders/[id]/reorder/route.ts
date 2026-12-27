import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { reorder } from "@/server/services/reorder";

export const POST = route(async (req, { id }) => {
  const user = await requireUser("customer");
  const { replace } = await body(req, z.object({ replace: z.boolean().default(false) }));
  return reorder(user.id, id, replace);
});

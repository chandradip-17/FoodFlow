import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { setOnline } from "@/server/services/delivery";

export const PATCH = route(async (req) => {
  const user = await requireUser("delivery");
  await setOnline(user.id, (await body(req, z.object({ isOnline: z.boolean() }))).isOnline);
});

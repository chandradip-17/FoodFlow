import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { respondToOffer } from "@/server/services/delivery";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("delivery");
  const { accept } = await body(req, z.object({ accept: z.boolean() }));
  await respondToOffer(user.id, z.uuid().parse(id), accept);
});

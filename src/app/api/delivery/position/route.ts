import { z } from "zod";
import { body, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { requireUser } from "@/server/auth/session";
import { setPosition } from "@/server/services/delivery";

export const POST = route(async (req) => {
  const user = await requireUser("delivery");
  const { lat, lng } = await body(req, z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }));
  await rateLimit(`position:${user.id}`, 60, 60);
  await setPosition(user.id, lat, lng);
});

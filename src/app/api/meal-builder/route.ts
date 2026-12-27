import { body, clientIp, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { getUser } from "@/server/auth/session";
import { getLocation } from "@/server/services/location";
import { buildMeal } from "@/server/services/meals";
import { builderSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const input = await body(req, builderSchema);
  await rateLimit(`builder:${clientIp(req)}`, 60, 600);
  return buildMeal(input, (await getUser("customer"))?.id, await getLocation());
});

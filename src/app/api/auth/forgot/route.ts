import { body, clientIp, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { requestReset } from "@/server/auth/service";
import { forgotSchema } from "@/lib/schemas";

// Always answers the same way, so it cannot be used to discover which emails have accounts.
export const POST = route(async (req) => {
  const { email } = await body(req, forgotSchema);
  await rateLimit(`forgot:${clientIp(req)}`, 5, 3600);
  await rateLimit(`forgot:${email}`, 3, 3600);
  return requestReset(email);
});

import { body, clientIp, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { resetPassword } from "@/server/auth/service";
import { resetSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const { token, password } = await body(req, resetSchema);
  await rateLimit(`reset:${clientIp(req)}`, 10, 3600);
  await resetPassword(token, password);
});

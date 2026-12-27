import { body, clientIp, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { register } from "@/server/auth/service";
import { signIn, takeGuestToken } from "@/server/auth/session";
import { adoptGuestCart } from "@/server/services/cart";
import { signupSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const input = await body(req, signupSchema);
  await rateLimit(`signup:${clientIp(req)}`, 10, 3600);
  const user = await register(input);
  await signIn(user);
  if (user.role === "customer") {
    const guest = await takeGuestToken();
    if (guest) await adoptGuestCart(guest, user.id);
  }
  return { role: user.role };
});

import { body, clientIp, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { authenticate } from "@/server/auth/service";
import { signIn, takeGuestToken } from "@/server/auth/session";
import { adoptGuestCart } from "@/server/services/cart";
import { loginSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const { email, password } = await body(req, loginSchema);
  await rateLimit(`login:${clientIp(req)}`, 30, 600);
  await rateLimit(`login:${email}`, 8, 600);
  const user = await authenticate(email, password);
  await signIn(user);
  if (user.role === "customer") {
    const guest = await takeGuestToken();
    if (guest) await adoptGuestCart(guest, user.id);
  }
  return { role: user.role };
});

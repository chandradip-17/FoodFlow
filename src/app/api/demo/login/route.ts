import { z } from "zod";
import { body, route } from "@/server/http";
import { signIn, takeGuestToken } from "@/server/auth/session";
import { adoptGuestCart } from "@/server/services/cart";
import { demoUser } from "@/server/services/demo";
import { DEMO_ACCOUNTS, ROLES, type Role } from "@/lib/demo";

export const POST = route(async (req) => {
  const { role, restaurantId } = await body(req, z.object({ role: z.enum(ROLES as [Role, ...Role[]]), restaurantId: z.uuid().optional() }));
  const user = await demoUser(role, restaurantId);
  await signIn(user);
  if (role === "customer") {
    const guest = await takeGuestToken();
    if (guest) await adoptGuestCart(guest, user.id);
  }
  return { home: DEMO_ACCOUNTS[role].home };
});

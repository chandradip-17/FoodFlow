import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { createCoupon } from "@/server/services/admin";
import { couponSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  await requireUser("admin");
  await createCoupon(await body(req, couponSchema));
});

import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { verifyRazorpayCheckout } from "@/server/payments";

export const POST = route(async (req) => {
  const user = await requireUser("customer");
  const i = await body(req, z.object({ orderId: z.uuid(), paymentId: z.string().max(100), signature: z.string().max(200) }));
  await verifyRazorpayCheckout(user.id, i.orderId, i.paymentId, i.signature);
});

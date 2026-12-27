import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { simulate } from "@/server/payments";
import { requireDemo } from "@/server/services/demo";

export const POST = route(async (req) => {
  requireDemo();
  const user = await requireUser("customer");
  const { orderId, outcome } = await body(req, z.object({ orderId: z.uuid(), outcome: z.enum(["success", "failure"]) }));
  await simulate(user.id, orderId, outcome);
});

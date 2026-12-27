import { body, route } from "@/server/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { requireUser } from "@/server/auth/session";
import { listOrders, placeOrder } from "@/server/services/orders";
import { placeOrderSchema } from "@/lib/schemas";

export const GET = route(async (req) => {
  const user = await requireUser("customer");
  return listOrders({ userId: user.id, page: Number(req.nextUrl.searchParams.get("page")) || 1 });
});
export const POST = route(async (req) => {
  const user = await requireUser("customer");
  const input = await body(req, placeOrderSchema);
  await rateLimit(`order:${user.id}`, 20, 600);
  const order = await placeOrder(user.id, input);
  return { id: order.id, status: order.status };
});

import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { addReview } from "@/server/services/orders";
import { reviewSchema } from "@/lib/schemas";

export const POST = route(async (req, { id }) => {
  const user = await requireUser("customer");
  const { rating, comment } = await body(req, reviewSchema);
  await addReview(user.id, id, rating, comment || null);
});

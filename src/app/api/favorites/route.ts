import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { toggleFavorite } from "@/server/services/account";
import { favoriteSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const user = await requireUser("customer");
  return toggleFavorite(user.id, await body(req, favoriteSchema));
});

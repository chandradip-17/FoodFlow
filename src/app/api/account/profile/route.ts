import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { saveProfile } from "@/server/services/account";
import { profileSchema } from "@/lib/schemas";

export const PUT = route(async (req) => {
  const user = await requireUser("customer");
  await saveProfile(user.id, await body(req, profileSchema));
});

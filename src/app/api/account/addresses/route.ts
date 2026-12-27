import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { addAddress, listAddresses } from "@/server/services/account";
import { addressSchema } from "@/lib/schemas";

export const GET = route(async () => listAddresses((await requireUser("customer")).id));
export const POST = route(async (req) => {
  const user = await requireUser("customer");
  return addAddress(user.id, await body(req, addressSchema));
});

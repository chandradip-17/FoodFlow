import { route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { listAddresses } from "@/server/services/account";
import { getCart } from "@/server/services/cart";

/** The cart priced for the address chosen at checkout. */
export const GET = route(async (req) => {
  const user = await requireUser("customer");
  const address = (await listAddresses(user.id)).find((a) => a.id === req.nextUrl.searchParams.get("addressId"));
  if (!address) throw new AppError(404, "not_found", "That address could not be found.");
  return getCart({ userId: user.id }, address);
});

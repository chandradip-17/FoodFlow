import { z } from "zod";
import { route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { makeDefaultAddress, removeAddress } from "@/server/services/account";

export const PATCH = route(async (_req, { id }) => makeDefaultAddress((await requireUser("customer")).id, z.uuid().parse(id)));
export const DELETE = route(async (_req, { id }) => removeAddress((await requireUser("customer")).id, z.uuid().parse(id)));

import { z } from "zod";
import { body, route } from "@/server/http";
import { signOut } from "@/server/auth/session";
import { ROLES, type Role } from "@/lib/demo";

export const POST = route(async (req) => {
  const { role } = await body(req, z.object({ role: z.enum(ROLES as [Role, ...Role[]]) }));
  await signOut(role);
});

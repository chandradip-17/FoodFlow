import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { setUserStatus } from "@/server/services/admin";
import { adminUserSchema } from "@/lib/schemas";

export const PATCH = route(async (req, { id }) => {
  const admin = await requireUser("admin");
  await setUserStatus(admin.id, z.uuid().parse(id), (await body(req, adminUserSchema)).status);
});

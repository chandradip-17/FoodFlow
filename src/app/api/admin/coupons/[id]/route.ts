import { z } from "zod";
import { body, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { setCouponActive } from "@/server/services/admin";

export const PATCH = route(async (req, { id }) => {
  await requireUser("admin");
  await setCouponActive(z.uuid().parse(id), (await body(req, z.object({ isActive: z.boolean() }))).isActive);
});

import { route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { listNotifications, markNotificationsRead } from "@/server/services/account";
import { AppError } from "@/server/errors";
import { ROLES, type Role } from "@/lib/demo";
import type { NextRequest } from "next/server";

const who = (req: NextRequest) => {
  const role = req.nextUrl.searchParams.get("as") as Role;
  if (!ROLES.includes(role)) throw new AppError(400, "role", "Unknown role.");
  return requireUser(role);
};
export const GET = route(async (req) => listNotifications((await who(req)).id));
export const POST = route(async (req) => markNotificationsRead((await who(req)).id));

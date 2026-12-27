import { cookies } from "next/headers";
import { z } from "zod";
import { body, route } from "@/server/http";

// A preference, not a secret: an area name or one of the customer's own address ids. Ownership is checked on read.
export const POST = route(async (req) => {
  const { place } = await body(req, z.object({ place: z.string().min(1).max(60) }));
  (await cookies()).set("ff_place", place, { path: "/", maxAge: 90 * 86400, sameSite: "lax", httpOnly: true });
});

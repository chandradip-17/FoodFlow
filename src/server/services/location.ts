import { cookies } from "next/headers";
import { and, desc, eq } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "../db";
import { addresses } from "../db/schema";
import { getUser } from "../auth/session";
import { AREAS, DEFAULT_AREA, type Area } from "@/lib/catalog";
import type { Point } from "@/lib/geo";

export type Location = Point & { label: string; area: string; addressId?: string };

/** Where we price delivery to: the chosen area or saved address, else the default address. */
export const getLocation = cache(async (): Promise<Location> => {
  const chosen = (await cookies()).get("ff_place")?.value;
  if (chosen && chosen in AREAS) return { ...AREAS[chosen as Area], label: chosen, area: chosen };
  const user = await getUser("customer");
  if (user) {
    const rows = await (await getDb()).select().from(addresses).where(and(eq(addresses.userId, user.id))).orderBy(desc(addresses.isDefault), addresses.createdAt);
    const a = rows.find((r) => r.id === chosen) ?? rows[0];
    if (a) return { lat: a.lat, lng: a.lng, label: a.label, area: a.area, addressId: a.id };
  }
  return { ...AREAS[DEFAULT_AREA], label: DEFAULT_AREA, area: DEFAULT_AREA };
});

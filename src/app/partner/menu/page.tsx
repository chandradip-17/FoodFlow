import type { Metadata } from "next";
import { MenuManager } from "@/components/portal/menu-manager";
import { pageUser } from "@/server/auth/session";
import { menuForPartner, restaurantOf } from "@/server/services/partner";
export const metadata: Metadata = { title: "Menu" };
export default async function Page() {
  const user = await pageUser("restaurant", "/partner/menu");
  const r = await restaurantOf(user.id);
  return <MenuManager {...await menuForPartner(r.id)} cuisine={r.cuisines[0]} />;
}

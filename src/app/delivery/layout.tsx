import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/shell";
import { pageUser } from "@/server/auth/session";
import { listNotifications } from "@/server/services/account";
export const metadata: Metadata = { title: { default: "Delivery", template: "%s | FoodFlow Delivery" } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await pageUser("delivery", "/delivery/dashboard");
  return <PortalShell role="delivery" name={user.name} unread={(await listNotifications(user.id)).unread}>{children}</PortalShell>;
}

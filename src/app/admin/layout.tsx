import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/shell";
import { pageUser } from "@/server/auth/session";
import { listNotifications } from "@/server/services/account";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | FoodFlow Admin" } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await pageUser("admin", "/admin/dashboard");
  return <PortalShell role="admin" name={user.name} unread={(await listNotifications(user.id)).unread}>{children}</PortalShell>;
}

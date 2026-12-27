import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/shell";
import { pageUser } from "@/server/auth/session";
import { listNotifications } from "@/server/services/account";
import { restaurantOf } from "@/server/services/partner";
export const metadata: Metadata = { title: { default: "Partner portal", template: "%s | FoodFlow Partner" } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await pageUser("restaurant", "/partner/dashboard");
  const [r, notes] = await Promise.all([restaurantOf(user.id), listNotifications(user.id)]);
  return (
    <PortalShell role="restaurant" name={user.name} place={r.name} unread={notes.unread}>
      {r.status !== "approved" && <p role="status" className="mb-6 rounded-2xl bg-amber-soft px-5 py-3.5 font-medium text-amber-ink">{r.status === "pending" ? "Your restaurant is waiting for approval. Set up your menu now; customers will see it once we approve it." : "Your restaurant is suspended and hidden from customers. Contact support."}</p>}
      {children}
    </PortalShell>
  );
}

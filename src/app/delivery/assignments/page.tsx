import type { Metadata } from "next";
import { Bike } from "lucide-react";
import { DeliveryCard, OnlineSwitch } from "@/components/portal/delivery-controls";
import { PageHead } from "@/components/portal/parts";
import { EmptyState } from "@/components/ui/bits";
import { pageUser } from "@/server/auth/session";
import { partnerDeliveries, partnerSummary } from "@/server/services/delivery";
export const metadata: Metadata = { title: "Deliveries" };
export default async function Page() {
  const user = await pageUser("delivery", "/delivery/assignments");
  const [{ partner }, live] = await Promise.all([partnerSummary(user.id), partnerDeliveries(user.id, "live")]);
  return (
    <><PageHead title="Deliveries"><OnlineSwitch online={partner.isOnline} /></PageHead>
      {live.length ? <div className="grid items-start gap-5 md:grid-cols-2">{live.map((d) => <DeliveryCard key={d.id + d.status + d.orderStatus} d={d} />)}</div> : <EmptyState icon={Bike} title={partner.isOnline ? "Waiting for the next order" : "You are offline"}>{partner.isOnline ? "New offers appear here by themselves." : "Switch to online to get offers."}</EmptyState>}</>
  );
}

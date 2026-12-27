import type { Metadata } from "next";
import Image from "@/components/photo";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { ReorderButton } from "@/components/shop/order-actions";
import { EmptyState, Pager, StatusBadge } from "@/components/ui/bits";
import { buttonStyles } from "@/components/ui/button";
import { dayTime, orderCode, rupees } from "@/lib/format";
import { ACTIVE } from "@/lib/order-status";
import { pageUser } from "@/server/auth/session";
import { listOrders } from "@/server/services/orders";

export const metadata: Metadata = { title: "Your orders" };
export default async function Orders({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await pageUser("customer", "/orders");
  const { orders, page, pages } = await listOrders({ userId: user.id, page: Number((await searchParams).page) || 1, size: 10 });
  return (
    <div className="wrap max-w-4xl pt-8">
      <h1 className="display text-4xl md:text-5xl">Your orders</h1>
      {orders.length === 0 ? <EmptyState icon={Receipt} title="No orders yet" action={{ href: "/discover", label: "Find something to eat" }}>When you order, you can track and repeat it from here.</EmptyState> : (
        <ul className="mt-6 divide-y divide-line">
          {orders.map((o) => {
            const live = ACTIVE.includes(o.status);
            return (
              <li key={o.id} className="flex flex-wrap items-start gap-4 py-6 sm:flex-nowrap">
                <Image src={o.image} alt="" width={88} height={88} className="size-18 rounded-2xl object-cover sm:size-22" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-lg font-semibold">{o.restaurant}</h2><StatusBadge status={o.status} /></div>
                  <p className="mt-0.5 text-muted">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</p>
                  <p className="tnum mt-1 text-sm text-muted">{orderCode(o.number)}, {dayTime(o.createdAt)}</p>
                </div>
                <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:flex-col sm:items-end">
                  <span className="tnum text-lg font-semibold">{rupees(o.total)}</span>
                  <div className="flex gap-2">
                    <Link href={live ? `/track/${o.id}` : `/orders/${o.id}`} className={buttonStyles({ variant: live ? "primary" : "outline", size: "sm" })}>{live ? "Track" : o.status === "pending_payment" ? "Pay now" : "Details"}</Link>
                    {!live && o.status !== "pending_payment" && <ReorderButton orderId={o.id} />}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pages={pages} href={(p) => `/orders?page=${p}`} />
    </div>
  );
}

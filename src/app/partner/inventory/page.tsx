import type { Metadata } from "next";
import { StockManager } from "@/components/portal/stock-manager";
import { pageUser } from "@/server/auth/session";
import { menuForPartner, restaurantOf } from "@/server/services/partner";
export const metadata: Metadata = { title: "Stock" };
export default async function Page() {
  const user = await pageUser("restaurant", "/partner/inventory");
  const { items } = await menuForPartner((await restaurantOf(user.id)).id);
  return <StockManager items={items.map(({ id, name, price, stock, lowStockAt, surplus, serves }) => ({ id, name, price, stock, lowStockAt, surplus, serves }))} />;
}

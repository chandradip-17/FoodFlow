import type { Metadata } from "next";
import { Checkout } from "@/components/shop/checkout";
import { pageUser } from "@/server/auth/session";
import { env, razorpayEnabled } from "@/server/env";
import { paymentOptions } from "@/server/payments";
import { listAddresses } from "@/server/services/account";
import { getLocation } from "@/server/services/location";

export const metadata: Metadata = { title: "Checkout" };
export default async function Page() {
  const user = await pageUser("customer", "/checkout");
  const [addresses, place] = await Promise.all([listAddresses(user.id), getLocation()]);
  return <Checkout addresses={addresses.map(({ id, label, line1, landmark, area, pincode, isDefault }) => ({ id, label, line1, landmark, area, pincode, isDefault }))} selected={place.addressId ?? addresses.find((a) => a.area === place.area)?.id ?? addresses[0]?.id ?? null} area={place.area} payments={paymentOptions()} razorpayKey={razorpayEnabled() ? env().RAZORPAY_KEY_ID! : null} />;
}

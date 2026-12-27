import { route } from "@/server/http";
import { handleWebhook } from "@/server/payments";

/** Razorpay calls this. The signature covers the raw bytes, so the body must not be parsed first. */
export const POST = route(async (req) => {
  await handleWebhook(await req.text(), req.headers.get("x-razorpay-signature") ?? "", req.headers.get("x-razorpay-event-id"), "razorpay");
});

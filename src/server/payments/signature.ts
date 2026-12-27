import { createHmac, timingSafeEqual } from "node:crypto";

export const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("hex");
export function verifySignature(payload: string, signature: string, secret: string) {
  const a = Buffer.from(sign(payload, secret)), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

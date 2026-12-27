import { and, eq, gt, isNull } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "../db";
import * as s from "../db/schema";
import { env, isDemo } from "../env";
import { AppError, conflict } from "../errors";
import { hashPassword, newToken, sha256, verifyPassword } from "./password";
import { AREAS, photo } from "@/lib/catalog";
import type { signupSchema } from "@/lib/schemas";

const badLogin = () => new AppError(401, "bad_credentials", "That email and password do not match.");
// Compared against when the email is unknown, so timing does not reveal which emails exist.
let decoy: Promise<string> | undefined;

export async function authenticate(email: string, password: string) {
  const db = await getDb();
  const [user] = await db.select().from(s.users).where(eq(s.users.email, email));
  const ok = await verifyPassword(password, user?.passwordHash ?? (await (decoy ??= hashPassword("decoy"))));
  if (!user || !ok || (user.isDemo && !isDemo())) throw badLogin();
  if (user.status !== "active") throw new AppError(403, "suspended", "This account is suspended. Contact support.");
  return { id: user.id, role: user.role };
}

export async function register(input: z.infer<typeof signupSchema>) {
  const db = await getDb();
  const passwordHash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const [user] = await tx.insert(s.users).values({ email: input.email, passwordHash, role: input.role }).onConflictDoNothing().returning();
    if (!user) throw conflict("email_taken", "An account with this email already exists. Sign in instead.");
    await tx.insert(s.profiles).values({ userId: user.id, fullName: input.fullName });
    if (input.role === "delivery") await tx.insert(s.deliveryPartners).values({ userId: user.id, vehicle: input.vehicle, plate: input.plate, isOnline: false });
    if (input.role === "restaurant") {
      const { lat, lng } = AREAS[input.area];
      const slug = `${input.restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kitchen"}-${newToken().slice(0, 5).toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
      const [r] = await tx.insert(s.restaurants).values({
        slug, name: input.restaurantName, description: `${input.cuisine} from ${input.area}.`, cuisines: [input.cuisine], coverImage: photo("1555396273-367ea4eb4db5", 1600),
        addressLine: input.addressLine, area: input.area, lat, lng, baseDeliveryFee: 2900, minOrder: 9900, status: "pending",
      }).returning();
      await tx.insert(s.restaurantStaff).values({ userId: user.id, restaurantId: r.id });
      await tx.insert(s.menuCategories).values({ restaurantId: r.id, name: "Menu" });
    }
    return { id: user.id, role: user.role };
  });
}

/** Built-in demo accounts have no inbox, so demo mode shows their link. Anyone else only ever gets an email: showing it would hand their account to a stranger. */
export async function requestReset(email: string): Promise<{ demoLink?: string; noEmail?: true }> {
  const db = await getDb();
  const e = env();
  // The same for every address, so it says nothing about who has an account.
  const result = e.RESEND_API_KEY && e.EMAIL_FROM ? {} : { noEmail: true as const };
  const [user] = await db.select().from(s.users).where(eq(s.users.email, email));
  if (!user || user.status !== "active" || (user.isDemo && !isDemo())) return result;
  const token = newToken();
  await db.insert(s.passwordResets).values({ tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + 30 * 6e4) });
  const path = `/reset-password?token=${token}`;
  if (user.isDemo) return { demoLink: path };
  if (result.noEmail) {
    console.error("Password reset requested but RESEND_API_KEY / EMAIL_FROM are not configured; no email was sent.");
    return result;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: e.EMAIL_FROM, to: email, subject: "Reset your FoodFlow password", text: `Use this link within 30 minutes to choose a new password:\n\n${e.APP_URL}${path}\n\nIf you did not ask for this, ignore this email.` }),
  });
  if (!res.ok) console.error("Password reset email failed", res.status);
  return result;
}

export async function resetPassword(token: string, password: string) {
  const db = await getDb();
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const [row] = await tx.update(s.passwordResets).set({ usedAt: new Date() })
      .where(and(eq(s.passwordResets.tokenHash, sha256(token)), isNull(s.passwordResets.usedAt), gt(s.passwordResets.expiresAt, new Date()))).returning();
    if (!row) throw new AppError(400, "bad_token", "This reset link has expired or was already used. Request a new one.");
    await tx.update(s.users).set({ passwordHash }).where(eq(s.users.id, row.userId));
    await tx.delete(s.sessions).where(eq(s.sessions.userId, row.userId)); // sign out everywhere
  });
}

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "../db";
import { profiles, sessions, users } from "../db/schema";
import { isDemo } from "../env";
import { AppError } from "../errors";
import { newToken, sha256 } from "./password";
import type { Role } from "@/lib/demo";

export type SessionUser = { id: string; email: string; role: Role; name: string; isDemo: boolean };

/**
 * One cookie per role. The customer app and the partner, delivery and admin portals are
 * separate products with separate sessions, so signing in to one never signs you out of another.
 */
const cookieName = (role: Role) => `ff_${role}`;
const DAYS = 14;
const cookieOptions = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.APP_URL?.startsWith("http://"), path: "/" } as const;

export async function lookupSession(token: string, role: Role): Promise<SessionUser | null> {
  const db = await getDb();
  const [row] = await db.select({ id: users.id, email: users.email, role: users.role, status: users.status, isDemo: users.isDemo, name: profiles.fullName })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId)).innerJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())));
  if (!row || row.role !== role || row.status !== "active" || (row.isDemo && !isDemo())) return null;
  return { id: row.id, email: row.email, role, name: row.name, isDemo: row.isDemo };
}

export const getUser = cache(async (role: Role): Promise<SessionUser | null> => {
  const token = (await cookies()).get(cookieName(role))?.value;
  return token ? lookupSession(token, role) : null;
});

/** API guard. */
export async function requireUser(role: Role) {
  const user = await getUser(role);
  if (!user) throw new AppError(401, "unauthenticated", "Please sign in to continue.");
  return user;
}
/** Page guard. */
export async function pageUser(role: Role, next: string) {
  const user = await getUser(role);
  if (!user) redirect(`/login?role=${role}&next=${encodeURIComponent(next)}`);
  return user;
}

export async function createSession(userId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await (await getDb()).insert(sessions).values({ tokenHash: sha256(token), userId, expiresAt });
  return { token, expiresAt };
}
export async function signIn(user: { id: string; role: string }) {
  const { token, expiresAt } = await createSession(user.id);
  (await cookies()).set(cookieName(user.role as Role), token, { ...cookieOptions, expires: expiresAt });
}
export async function signOut(role: Role) {
  const jar = await cookies();
  const token = jar.get(cookieName(role))?.value;
  if (token) await (await getDb()).delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(cookieName(role));
}

/** Owner of a cart or chat: a signed-in customer, or an anonymous guest token. */
export type Owner = { userId: string; guestToken?: undefined } | { userId?: undefined; guestToken: string };
const GUEST = "ff_guest";
export async function getOwner(): Promise<Owner | null> {
  const user = await getUser("customer");
  if (user) return { userId: user.id };
  const guestToken = (await cookies()).get(GUEST)?.value;
  return guestToken ? { guestToken } : null;
}
export async function ensureOwner(): Promise<Owner> {
  const owner = await getOwner();
  if (owner) return owner;
  const guestToken = newToken();
  (await cookies()).set(GUEST, guestToken, { ...cookieOptions, maxAge: 30 * 86400 });
  return { guestToken };
}
export async function takeGuestToken() {
  const jar = await cookies();
  const token = jar.get(GUEST)?.value;
  if (token) jar.delete(GUEST);
  return token;
}

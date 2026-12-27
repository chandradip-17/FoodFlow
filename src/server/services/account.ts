import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "../db";
import * as s from "../db/schema";
import { conflict, notFound } from "../errors";
import { dishesByIds, toCard } from "./catalog";
import type { Location } from "./location";
import { AREAS, type DietPref } from "@/lib/catalog";
import type { addressSchema, favoriteSchema, profileSchema } from "@/lib/schemas";

export const listAddresses = async (userId: string) => (await getDb()).select().from(s.addresses).where(eq(s.addresses.userId, userId)).orderBy(desc(s.addresses.isDefault), asc(s.addresses.createdAt));

export async function addAddress(userId: string, input: z.infer<typeof addressSchema>) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(s.addresses).where(eq(s.addresses.userId, userId));
    if (n >= 10) throw conflict("limit", "You can save up to 10 addresses. Remove one first.");
    const isDefault = input.isDefault || n === 0;
    if (isDefault) await tx.update(s.addresses).set({ isDefault: false }).where(eq(s.addresses.userId, userId));
    const { lat, lng } = AREAS[input.area];
    const [row] = await tx.insert(s.addresses).values({ ...input, landmark: input.landmark || null, isDefault, userId, lat, lng }).returning();
    return row;
  });
}
export async function removeAddress(userId: string, id: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [gone] = await tx.delete(s.addresses).where(and(eq(s.addresses.id, id), eq(s.addresses.userId, userId))).returning();
    if (!gone) throw notFound("That address");
    if (gone.isDefault) await tx.execute(sql`update addresses set is_default = true where id = (select id from addresses where user_id = ${userId} order by created_at limit 1)`);
  });
}
export async function makeDefaultAddress(userId: string, id: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.update(s.addresses).set({ isDefault: false }).where(eq(s.addresses.userId, userId));
    const [row] = await tx.update(s.addresses).set({ isDefault: true }).where(and(eq(s.addresses.id, id), eq(s.addresses.userId, userId))).returning();
    if (!row) throw notFound("That address");
  });
}

export async function getProfile(userId: string) {
  const db = await getDb();
  const [row] = await db.select({ p: s.profiles, d: s.dietaryPreferences, email: s.users.email }).from(s.profiles).innerJoin(s.users, eq(s.users.id, s.profiles.userId)).leftJoin(s.dietaryPreferences, eq(s.dietaryPreferences.userId, s.profiles.userId)).where(eq(s.profiles.userId, userId));
  return { email: row.email, fullName: row.p.fullName, phone: row.p.phone, budgetPerPerson: row.p.budgetPerPerson, diet: (row.d?.diet ?? "any") as DietPref, spiceLevel: row.d?.spiceLevel ?? null, cuisines: row.d?.cuisines ?? [], avoidAllergens: row.d?.avoidAllergens ?? [] };
}
export async function saveProfile(userId: string, i: z.infer<typeof profileSchema>) {
  const db = await getDb();
  const prefs = { diet: i.diet, spiceLevel: i.spiceLevel ?? null, cuisines: i.cuisines, avoidAllergens: i.avoidAllergens };
  await db.transaction(async (tx) => {
    await tx.update(s.profiles).set({ fullName: i.fullName, phone: i.phone ?? null, budgetPerPerson: i.budgetPerPerson || null }).where(eq(s.profiles.userId, userId));
    await tx.insert(s.dietaryPreferences).values({ userId, ...prefs }).onConflictDoUpdate({ target: s.dietaryPreferences.userId, set: prefs });
  });
}

export async function favoriteIds(userId: string | undefined) {
  if (!userId) return [];
  const rows = await (await getDb()).select().from(s.favorites).where(eq(s.favorites.userId, userId));
  return rows.map((r) => (r.restaurantId ?? r.menuItemId)!);
}
export async function toggleFavorite(userId: string, target: z.infer<typeof favoriteSchema>) {
  const db = await getDb();
  const where = and(eq(s.favorites.userId, userId), "restaurantId" in target ? eq(s.favorites.restaurantId, target.restaurantId) : eq(s.favorites.menuItemId, target.menuItemId));
  const gone = await db.delete(s.favorites).where(where).returning();
  if (gone.length) return { favorite: false };
  const [exists] = "restaurantId" in target ? await db.select({ id: s.restaurants.id }).from(s.restaurants).where(eq(s.restaurants.id, target.restaurantId)) : await db.select({ id: s.menuItems.id }).from(s.menuItems).where(eq(s.menuItems.id, target.menuItemId));
  if (!exists) throw notFound();
  await db.insert(s.favorites).values({ userId, ...target }).onConflictDoNothing();
  return { favorite: true };
}
export async function getFavorites(userId: string, at: Location) {
  const db = await getDb();
  const favs = await db.select().from(s.favorites).where(eq(s.favorites.userId, userId)).orderBy(desc(s.favorites.createdAt));
  const rids = favs.flatMap((f) => f.restaurantId ?? []);
  const [rows, dishes] = await Promise.all([rids.length ? db.select().from(s.restaurants).where(and(inArray(s.restaurants.id, rids), eq(s.restaurants.status, "approved"))) : [], dishesByIds(favs.flatMap((f) => f.menuItemId ?? []))]);
  return { restaurants: rows.map((r) => toCard(r, at)), dishes };
}

export async function listNotifications(userId: string) {
  const db = await getDb();
  const items = await db.select({ id: s.notifications.id, title: s.notifications.title, body: s.notifications.body, href: s.notifications.href, readAt: s.notifications.readAt, createdAt: s.notifications.createdAt }).from(s.notifications).where(eq(s.notifications.userId, userId)).orderBy(desc(s.notifications.createdAt)).limit(20);
  return { items, unread: items.filter((i) => !i.readAt).length };
}
export const markNotificationsRead = async (userId: string) => { await (await getDb()).update(s.notifications).set({ readAt: new Date() }).where(and(eq(s.notifications.userId, userId), isNull(s.notifications.readAt))); };

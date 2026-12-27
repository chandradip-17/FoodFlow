import type { Metadata } from "next";
import Link from "next/link";
import { AddressBook, LogOutButton, PreferencesForm } from "@/components/shop/profile";
import { ThemePicker } from "@/components/theme-toggle";
import { pageUser } from "@/server/auth/session";
import { getProfile, listAddresses, listNotifications } from "@/server/services/account";
import { getLocation } from "@/server/services/location";
import { dayTime } from "@/lib/format";

export const metadata: Metadata = { title: "Profile" };
export default async function Profile() {
  const user = await pageUser("customer", "/profile");
  const [profile, addresses, notices, place] = await Promise.all([getProfile(user.id), listAddresses(user.id), listNotifications(user.id), getLocation()]);
  return (
    <div className="wrap max-w-4xl pt-8">
      <h1 className="display text-4xl md:text-5xl">{profile.fullName}</h1>
      <p className="mt-1 text-muted">{profile.email}</p>
      <div className="mt-10 grid gap-14">
        <section aria-labelledby="prefs"><h2 id="prefs" className="display text-2xl">Details and tastes</h2><p className="mb-5 mt-1 text-muted">Recommendations, MealMate and the meal builder all start from these.</p><PreferencesForm profile={profile} /></section>
        <section aria-labelledby="addr"><h2 id="addr" className="display mb-5 text-2xl">Addresses</h2><AddressBook addresses={addresses} area={place.area} /></section>
        <section aria-labelledby="theme"><h2 id="theme" className="display mb-4 text-2xl">Theme</h2><ThemePicker /></section>
        <section aria-labelledby="notes"><h2 id="notes" className="display text-2xl">Recent notifications</h2>
          {notices.items.length ? <ul className="mt-3 divide-y divide-line">{notices.items.slice(0, 6).map((n) => <li key={n.id} className="flex justify-between gap-4 py-3"><Link href={n.href ?? "/orders"} className="min-w-0 underline-offset-4 hover:underline"><span className="font-medium">{n.title}</span><span className="block text-sm text-muted">{n.body}</span></Link><time className="tnum shrink-0 text-sm text-muted">{dayTime(n.createdAt)}</time></li>)}</ul> : <p className="mt-3 text-muted">Order updates will appear here.</p>}
        </section>
        <div><LogOutButton /></div>
      </div>
    </div>
  );
}

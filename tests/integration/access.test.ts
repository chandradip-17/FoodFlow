import { eq, sql } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { authenticate, register, requestReset, resetPassword } from "@/server/auth/service";
import { readImage, storeImage } from "@/server/storage";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, ROLES } from "@/lib/demo";
import { getOrder } from "@/server/services/orders";
import { setUserStatus } from "@/server/services/admin";
import { demoUser } from "@/server/services/demo";
import { code, dish, fill, getDb, newCustomer, order, owner, s, setStock } from "./helpers";

afterEach(() => vi.unstubAllEnvs());

describe("accounts", () => {
  it("signs in every demo account, but only in demo mode", async () => {
    for (const r of ROLES) expect((await authenticate(DEMO_ACCOUNTS[r].email, DEMO_PASSWORD)).role).toBe(r);
    vi.stubEnv("DEMO_MODE", "false");
    for (const r of ROLES) expect(await code(authenticate(DEMO_ACCOUNTS[r].email, DEMO_PASSWORD))).toBe("bad_credentials");
  });
  it("gives the same answer for a wrong password and an unknown email", async () => {
    expect(await code(authenticate(DEMO_ACCOUNTS.customer.email, "wrong"))).toBe("bad_credentials");
    expect(await code(authenticate("nobody@example.test", "wrong"))).toBe("bad_credentials");
  });
  it("resets a password once per link", async () => {
    const { id } = await register({ role: "customer", email: "reset@example.test", password: "first password", fullName: "Reset Me" });
    await (await getDb()).update(s.users).set({ isDemo: true }).where(eq(s.users.id, id));
    const token = new URL((await requestReset("reset@example.test")).demoLink!, "http://x").searchParams.get("token")!;
    await resetPassword(token, "second password");
    expect(await code(authenticate("reset@example.test", "first password"))).toBe("bad_credentials");
    expect(await code(authenticate("reset@example.test", "second password"))).toBe("ok");
    expect(await code(resetPassword(token, "third password"))).not.toBe("ok");
  });
  it("never reveals a reset link outside demo mode", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await requestReset("reset@example.test")).toEqual({ noEmail: true });
  });
  it("never shows a visitor's reset link on a public demo site", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await register({ role: "customer", email: "visitor@example.test", password: "some password", fullName: "Visitor" });
    expect(await requestReset("visitor@example.test")).toEqual(await requestReset("nobody@example.test"));
    expect(await requestReset("visitor@example.test")).toEqual({ noEmail: true });
  });
  it("stores a menu photo and reads the same bytes back", async () => {
    const bytes = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(Array.from({ length: 256 }, (_, i) => i))]);
    const url = await storeImage(new File([bytes], "photo.png"));
    const image = await readImage(url.split("/").pop()!);
    expect(image.type).toBe("image/png");
    expect(Buffer.compare(Buffer.from(image.bytes), bytes)).toBe(0);
    expect(await code(readImage("../../.env"))).toBe("not_found");
    expect(await code(storeImage(new File(["<svg/>"], "photo.png")))).toBe("type");
  });
  it("locks out a suspended customer", async () => {
    const { id } = await register({ role: "customer", email: "out@example.test", password: "some password", fullName: "Out" });
    await setUserStatus((await demoUser("admin")).id, id, "suspended");
    expect(await code(authenticate("out@example.test", "some password"))).toBe("suspended");
  });
});

describe("private orders", () => {
  let a: Awaited<ReturnType<typeof newCustomer>>, b: typeof a, orderId: string;
  beforeAll(async () => {
    const item = await dish("Paneer Butter Masala");
    await setStock(item.id, 20);
    [a, b] = [await newCustomer(), await newCustomer()];
    await fill(a.id, item.id);
    orderId = (await order(a)).id;
  });
  it("are visible to the customer, their restaurant and admins only", async () => {
    expect(await code(getOrder(orderId, { role: "customer", id: a.id }))).toBe("ok");
    expect(await code(getOrder(orderId, await owner()))).toBe("ok");
    expect(await code(getOrder(orderId, { role: "admin", id: "x" }))).toBe("ok");
    expect(await code(getOrder(orderId, { role: "customer", id: b.id }))).toBe("not_found");
    expect(await code(getOrder(orderId, await owner("greenhouse-kitchen")))).toBe("forbidden");
    expect(await code(getOrder(orderId, { role: "delivery", id: (await demoUser("delivery")).id }))).toBe("forbidden");
  });

  /** Runs a query the way a Supabase client with this person's token would. */
  const as = async (role: "anon" | "authenticated", sub: string | null, query: ReturnType<typeof sql>) => (await getDb()).transaction(async (tx) => {
    await tx.execute(sql`select set_config('request.jwt.claims', ${JSON.stringify(sub ? { sub } : {})}, true)`);
    await tx.execute(sql.raw(`set local role ${role}`));
    return (await tx.execute(query)).rows as Record<string, unknown>[];
  });
  it("are also protected inside the database by row level security", async () => {
    const mine = sql`select id from orders where id = ${orderId}`;
    expect(await as("authenticated", a.id, mine)).toHaveLength(1);
    expect(await as("authenticated", b.id, mine)).toHaveLength(0);
    expect(await as("authenticated", (await owner()).id, mine)).toHaveLength(1);
    expect(await as("authenticated", (await owner("greenhouse-kitchen")).id, mine)).toHaveLength(0);
    expect(await as("authenticated", b.id, sql`select id from addresses where user_id = ${a.id}`)).toHaveLength(0);
    expect(await as("authenticated", a.id, sql`select id from addresses`)).toHaveLength(1);
    await expect(as("anon", null, mine)).rejects.toThrow();
    await expect(as("authenticated", a.id, sql`update orders set total = 1 where id = ${orderId}`)).rejects.toThrow();
    await expect(as("authenticated", a.id, sql`select password_hash from users`)).rejects.toThrow();
    expect((await as("anon", null, sql`select id from restaurants`)).length).toBeGreaterThanOrEqual(8);
  });
});

it("makes an administrator only from an existing customer account", async () => {
  const { makeAdmin } = await import("@/server/services/admin");
  const c = await newCustomer();
  const [{ email }] = await (await getDb()).select({ email: s.users.email }).from(s.users).where(eq(s.users.id, c.id));
  await makeAdmin(email.toUpperCase());
  expect((await (await getDb()).select({ role: s.users.role }).from(s.users).where(eq(s.users.id, c.id)))[0].role).toBe("admin");
  await expect(makeAdmin("nobody@example.test")).rejects.toThrow(/No customer account/);
});

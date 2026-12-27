import { expect, test, type Browser } from "@playwright/test";

const portal = async (browser: Browser, role: string, path: string) => {
  const page = await (await browser.newContext()).newPage();
  expect((await page.request.post("/api/demo/login", { data: { role } })).ok()).toBe(true);
  await page.goto(path);
  return page;
};

test("customer, restaurant and rider complete one order, live", async ({ page, browser }) => {
  test.setTimeout(75_000);
  const kitchen = await portal(browser, "restaurant", "/partner/orders");
  const rider = await portal(browser, "delivery", "/delivery/assignments");
  await page.request.post("/api/demo/login", { data: { role: "customer" } });

  await test.step("MealMate finds dinner inside the budget", async () => {
    await page.goto("/meal-mate");
    await page.getByRole("textbox", { name: /message/i }).fill("Find me a vegetarian dinner for two under ₹500.");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /add .*(cart|bundle|meal)/i }).first()).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /add .*(cart|bundle|meal)/i }).first().click();
  });

  let code = "";
  await test.step("checkout: a declined payment can be retried", async () => {
    await expect(page.getByRole("dialog").getByRole("link", { name: /checkout/i })).toBeVisible();
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /upi/i }).check({ force: true });
    await page.getByRole("button", { name: /continue to payment/i }).click();
    await page.getByRole("button", { name: /decline|fail/i }).click();
    await expect(page.getByText(/simulated decline/i).first()).toBeVisible();
    await page.getByRole("button", { name: /approve|succe/i }).click();
    await page.waitForURL(/\/track\//);
    code = (await page.getByText(/FF-?\d+/).first().innerText()).match(/FF-?\d+/)![0];
  });

  const stage = (name: string) => expect(page.locator('li[aria-current="step"]')).toContainText(name, { timeout: 15_000 });
  await stage("Order placed");
  const kitchenCard = () => kitchen.getByRole("heading", { name: code, exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded-card')][1]");
  const riderCard = () => rider.getByRole("heading", { name: code, exact: true }).locator("xpath=ancestor::div[contains(@class,'rounded-card')][1]");

  await test.step("the kitchen sees it without reloading and cooks it", async () => {
    await expect(kitchenCard()).toBeVisible({ timeout: 15_000 });
    await kitchenCard().getByRole("button", { name: "Accept" }).click();
    await stage("Restaurant confirmed");
    await kitchenCard().getByRole("button", { name: "Start cooking" }).click();
    await stage("Preparing food");
  });
  await test.step("the rider accepts, collects and delivers", async () => {
    await riderCard().getByRole("button", { name: "Accept delivery" }).click();
    await expect(riderCard().getByText(/kitchen is still working/)).toBeVisible();
    await kitchenCard().getByRole("button", { name: "Mark as ready" }).click();
    await stage("Ready for pickup");
    await riderCard().getByRole("button", { name: "I have collected it" }).click();
    await stage("Out for delivery");
    await expect(page.getByText("Simulated movement", { exact: false })).toBeVisible();
    await riderCard().getByRole("button", { name: "Mark as delivered" }).click();
  });
  await stage("Delivered");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Delivered at");
  await expect(kitchen.getByRole("heading", { name: code, exact: true })).toHaveCount(0);
});

test("a guest can browse, add a dish and is asked to sign in before paying", async ({ page }) => {
  await page.goto("/restaurants/saffron-lane");
  await page.getByRole("button", { name: "Add Punjabi Samosa Pair" }).first().click();
  await expect(page.getByRole("button", { name: /Cart, 1 item/ })).toBeVisible();
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/login\?role=customer&next=%2Fcheckout/);
  // A click that lands before the page is interactive is lost, so try again like a person would.
  await expect(async () => {
    if (page.url().includes("/login")) await page.getByRole("button", { name: "Customer", exact: true }).click({ timeout: 1000 });
    await expect(page).toHaveURL(/\/checkout$/, { timeout: 3000 });
  }).toPass();
  await expect(page.getByText("Punjabi Samosa Pair").first()).toBeVisible(); // the guest cart came along
});

test("each role is kept out of the others' API and pages", async ({ browser }) => {
  const calls: Record<string, [string, string][]> = {
    restaurant: [["PATCH", "/api/partner/storefront"], ["POST", "/api/partner/items"]],
    admin: [["PATCH", "/api/admin/users/00000000-0000-4000-8000-000000000000"], ["POST", "/api/admin/coupons"]],
    delivery: [["PATCH", "/api/delivery/status"], ["POST", "/api/delivery/position"]],
  };
  for (const role of ["none", "customer", "restaurant", "delivery"]) {
    const { request, close } = await (async () => { const c = await browser.newContext(); return { request: c.request, close: () => c.close() }; })();
    if (role !== "none") await request.post("/api/demo/login", { data: { role } });
    for (const [owner, list] of Object.entries(calls)) if (owner !== role) for (const [method, url] of list) expect((await request.fetch(url, { method, data: {} })).status(), `${role} ${method} ${url}`).toBe(401);
    for (const path of ["/admin/dashboard", "/partner/dashboard", "/delivery/dashboard"]) if (!path.startsWith(`/${role === "restaurant" ? "partner" : role}`)) expect((await request.get(path)).url(), `${role} ${path}`).toContain("/login");
    await close();
  }
});

test("writes from another website are refused", async ({ request }) => {
  const res = await request.post("/api/demo/login", { data: { role: "customer" }, headers: { origin: "https://evil.example" } });
  expect(res.status()).toBe(403);
});

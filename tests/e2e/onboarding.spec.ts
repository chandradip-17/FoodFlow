import { expect, test } from "@playwright/test";

test("a new restaurant signs up, adds a dish with a photo, is approved and goes live", async ({ page, browser }) => {
  const name = `Nasi House ${Date.now() % 1e6}`;
  await page.goto("/signup?role=restaurant", { waitUntil: "networkidle" });
  await page.getByLabel("Your name").fill("Tess Ong");
  await page.getByLabel("Email").fill(`owner-${Date.now()}@example.test`);
  await page.getByLabel("Password").fill("a-long-test-password");
  await page.getByLabel("Restaurant name").fill(name);
  await page.getByLabel("Street address").fill("12 Test Street");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/partner\//);
  await expect(page.getByText(/waiting for approval/)).toBeVisible();

  await page.goto("/partner/menu", { waitUntil: "networkidle" });
  if (await page.getByRole("button", { name: "Add dish" }).isDisabled()) {
    await page.getByLabel("New category").fill("Rice");
    await page.getByRole("button", { name: "Add category" }).click();
  }
  await page.getByRole("button", { name: "Add dish" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Name", { exact: true }).fill("Nasi Goreng");
  await form.getByLabel("Description").fill("Fried rice with sweet soy and crisp shallots.");
  await form.getByLabel("Price (₹)").fill("180");
  await form.getByLabel("Portions in stock").fill("12");
  const photo = await page.screenshot({ clip: { x: 0, y: 0, width: 120, height: 120 } });
  // A text file renamed to .png is refused: the server looks at the bytes.
  await form.locator('input[type="file"]').setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await expect(form.getByText("Use a JPG, PNG or WebP image.")).toBeVisible();
  await form.locator('input[type="file"]').setInputFiles({ name: "dish.png", mimeType: "image/png", buffer: photo });
  await expect(form.getByAltText("Current photo")).toBeVisible();
  await form.getByRole("button", { name: "Add to menu" }).click();
  await expect(page.getByText("Nasi Goreng").first()).toBeVisible();
  await expect(form).toBeHidden();

  const guest = await (await browser.newContext()).newPage();
  const find = async () => { await guest.goto(`/search?q=${encodeURIComponent(name)}`); return guest.locator("#main").getByRole("link", { name: new RegExp(name) }).count(); };
  expect(await find()).toBe(0);

  const admin = await (await browser.newContext()).newPage();
  await admin.request.post("/api/demo/login", { data: { role: "admin" } });
  await admin.goto(`/admin/restaurants?q=${encodeURIComponent(name)}`, { waitUntil: "networkidle" });
  await admin.getByRole("row", { name: new RegExp(name) }).getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText(`${name} is live`)).toBeVisible();
  expect(await find()).toBeGreaterThan(0);
});

test("the control room shows all three portals signed in side by side", async ({ page }) => {
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open split view" }).click();
  const pane = (name: string) => page.getByRole("region", { name }).locator("iframe").contentFrame();
  await expect(pane("Customer").getByRole("heading", { level: 1 })).toContainText("Your next meal", { timeout: 15_000 });
  await expect(pane("Restaurant").getByRole("heading", { level: 1 })).toHaveText("Orders", { timeout: 15_000 });
  await expect(pane("Rider").getByRole("heading", { level: 1 })).toHaveText("Deliveries", { timeout: 15_000 });
});

test("a dish can be added and the cart closed with the keyboard alone", async ({ page }) => {
  await page.goto("/restaurants/saffron-lane", { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /skip to/i })).toBeFocused();
  await page.keyboard.press("Enter");
  const add = page.getByRole("button", { name: "Add Punjabi Samosa Pair" }).first();
  for (let i = 0; i < 80 && !(await add.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  expect(await add.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe("none");
  await page.keyboard.press("Enter");
  const cart = page.getByRole("button", { name: /Cart, 1 item/ });
  await expect(cart).toBeAttached();
  if (!(await page.getByRole("dialog").count())) { await cart.focus(); await page.keyboard.press("Enter"); }
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

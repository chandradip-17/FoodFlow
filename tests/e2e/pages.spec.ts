import { expect, test } from "@playwright/test";

const PAGES: Record<string, string[]> = {
  customer: ["/", "/discover", "/search?q=biryani", "/restaurants/saffron-lane", "/meal-mate", "/smart-meal-builder", "/cart", "/orders", "/favorites", "/profile"],
  restaurant: ["/partner/dashboard", "/partner/orders", "/partner/menu", "/partner/inventory", "/partner/analytics"],
  admin: ["/admin/dashboard", "/admin/users", "/admin/restaurants", "/admin/orders", "/admin/coupons"],
  delivery: ["/delivery/dashboard", "/delivery/assignments"],
};
/** The page clips sideways overflow, so scrollWidth cannot reveal it. Look for elements that end off screen outside a scroller. */
function cutOff() {
  const width = document.documentElement.clientWidth;
  const scrolls = (e: Element | null): boolean => Boolean(e && e !== document.body && (/(auto|scroll|hidden|clip)/.test(getComputedStyle(e).overflowX) || scrolls(e.parentElement)));
  return [...document.querySelectorAll("main *, header *, footer *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.right > width + 1 && !scrolls(e.parentElement); }).slice(0, 4).map((e) => `${e.tagName}.${e.getAttribute("class")?.slice(0, 80)} ${Math.round(e.getBoundingClientRect().right)}`);
}
/** Header controls must not sit on top of each other. */
function headerOverlap() {
  const boxes = [...document.querySelectorAll("header a, header button")].map((e) => ({ name: e.getAttribute("aria-label") ?? e.textContent, r: e.getBoundingClientRect() })).filter((x) => x.r.width > 0);
  return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1).map((b) => `${a.name} over ${b.name}`));
}
for (const [role, paths] of Object.entries(PAGES)) for (const [device, width] of [["phone", 375], ["desktop", 1280]] as const) {
  test(`${role} pages on ${device}: no errors, no sideways scroll, one heading`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    // Third-party photos and map tiles are not what is being tested here.
    await page.route(/_next\/image|unsplash|openstreetmap/, (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"/>' }));
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    await page.request.post("/api/demo/login", { data: { role } });
    for (const path of paths) {
      await page.goto(path, { waitUntil: "load" });
      await expect(page.locator("h1"), path).toHaveCount(1);
      expect(await page.evaluate(cutOff), `${path} runs past the edge of the screen`).toEqual([]);
      expect(await page.evaluate(headerOverlap), `${path} header`).toEqual([]);
      expect(await page.evaluate(() => [...document.querySelectorAll("button,a[href]")].filter((e) => !(e.textContent?.trim() || e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.querySelector("img[alt]:not([alt=''])"))).map((e) => e.outerHTML.slice(0, 120))), `${path} unnamed controls`).toEqual([]);
      expect(problems, path).toEqual([]);
    }
  });
}

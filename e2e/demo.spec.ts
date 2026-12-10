import { expect, test } from "@playwright/test";

test("landing → demo story → dashboard → share page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Your 2026 on Meta/ })).toBeVisible();
  await page.getByTestId("demo-lumiere").getByRole("link", { name: /Play the story/ }).click();
  const story = page.getByTestId("story");
  await expect(story).toHaveAttribute("data-slide", "intro");
  await expect(page.getByRole("heading", { name: /Café Lumière/ })).toBeVisible();
  await page.getByTestId("next").click();
  await expect(story).toHaveAttribute("data-slide", "spend");
  await expect(page.getByText("€8,147")).toBeVisible();
  const ids: string[] = [];
  for (let i = 0; i < 20; i++) {
    ids.push((await story.getAttribute("data-slide")) ?? "");
    if (ids.at(-1) === "persona") break;
    await page.keyboard.press("ArrowRight");
  }
  expect(ids).toEqual(["spend", "trend", "top", "waste", "creative", "hooks", "audience", "organic", "habits", "cross", "toast", "roast", "plan", "persona"]);
  await page.getByTestId("share").click();
  const link = page.getByTestId("share-link").getByRole("link");
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  await page.goto(href!);
  await expect(page.getByTestId("share-page")).toContainText("Café Lumière");
  await expect(page.getByTestId("share-page")).toContainText("demo data");
  const card = await page.request.get(href!.replace("/s/", "/api/share/") + "/card.png");
  expect(card.headers()["content-type"]).toBe("image/png");
});

test("dashboard tabs all render for every demo brand", async ({ page }) => {
  for (const id of ["lumiere", "dewdrop", "ironclad"]) {
    await page.goto(`/dashboard/demo/${id}`);
    for (const tab of ["Overview", "Ads", "Creatives & hooks", "Audiences", "Organic", "2027 plan", "Share"]) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.locator(".tab-body")).toBeVisible();
    }
    await page.getByRole("tab", { name: "Ads" }).click();
    await expect(page.getByTestId("ad-waste")).toHaveCount(5);
    expect(await page.getByTestId("ad-top").count()).toBeGreaterThanOrEqual(4);
  }
});

test("connect page explains test mode when Meta isn't configured", async ({ page }) => {
  await page.goto("/connect");
  await expect(page.getByTestId("connect-disabled")).toContainText("ads_read");
  await page.goto("/api/meta/login");
  await expect(page).toHaveURL(/\/connect\?error=not_configured/);
  await expect(page.getByText(/isn't switched on/)).toBeVisible();
});

test("legal pages and theme toggle", async ({ page }) => {
  for (const [path, id] of [
    ["/privacy", "privacy"],
    ["/terms", "terms"],
    ["/data-deletion", "data-deletion"],
  ]) {
    await page.goto(path);
    await expect(page.getByTestId(id)).toBeVisible();
  }
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.getByRole("button", { name: /Switch to/ }).click();
  const after = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(after).not.toBe(before);
});

test("mobile story fits the screen", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto("/wrap/demo/ironclad");
  await page.getByTestId("next").click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await ctx.close();
});

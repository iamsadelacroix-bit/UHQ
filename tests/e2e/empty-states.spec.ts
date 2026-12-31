import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function demo(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

async function clearStarterData(page: import("@playwright/test").Page) {
  await page.evaluate(() => {
    const key = "lifehq.demo.v6";
    const data = JSON.parse(localStorage.getItem(key) || "null");
    if (!data) return;
    data.checkins = [];
    data.meals = [];
    data.routines = [];
    data.routine_items = [];
    data.routine_checks = [];
    data.beauty_items = [];
    data.tasks = [];
    data.calendar_events = [];
    data.settings.prefs.habits = [];
    data.settings.prefs.habitLogs = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
}

test("empty states stay warm, skip sad faces, and open the add flow", async ({ page }) => {
  await demo(page);
  await clearStarterData(page);

  await page.goto("/wellness");
  const wellnessEmpty = page.getByText("Your wellness space is ready ✨ Add your first habit or class.");
  await expect(wellnessEmpty).toBeVisible();
  await expect(page.locator(".empty-mark")).toBeVisible();
  await expect(page.locator(".empty-state svg path[d*='M62 46']")).toHaveCount(0);
  await page.locator(".empty-state").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "/opt/cursor/artifacts/iphone-empty-wellness.png" });
  await page.getByRole("button", { name: "+ Add now" }).click();
  await expect(page.getByRole("dialog", { name: "New habit" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.goto("/home");
  const homeEmpty = page.getByText("Your home space is ready ✨ Add your first routine and the week can start gently.");
  await expect(homeEmpty).toBeVisible();
  await page.locator(".empty-state").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "/opt/cursor/artifacts/iphone-empty-life.png" });
  await page.getByRole("button", { name: "+ Add now" }).click();
  await page.getByRole("dialog", { name: "New routine" }).getByRole("button", { name: "Save", exact: true }).click();
  await expect(homeEmpty).toHaveCount(0);

  await page.goto("/wellness/meals");
  await expect(page.getByRole("heading", { name: "Meals & hydration" })).toBeVisible();
  const mealsEmpty = page.getByText(/Today’s meals are a fresh page/);
  await expect(mealsEmpty).toBeVisible();
  await page.locator(".empty-state").evaluate((node) => node.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
  await expect(page.getByRole("button", { name: "+ Add now" })).toBeVisible();
  await page.screenshot({ path: "/opt/cursor/artifacts/iphone-empty-meals.png" });
  await page.getByRole("button", { name: "+ Add now" }).click();
  await expect(page.locator("#meal-what")).toBeFocused();
});

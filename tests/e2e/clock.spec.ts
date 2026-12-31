import { expect, test } from "@playwright/test";

test.use({ timezoneId: "America/New_York" });

test("today stays current when the clock moves from 7:03 PM to 10:49 PM", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-31T00:03:00.000Z") });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: "Good evening, Alex" })).toBeVisible();
  await expect(page.getByText("7:03 PM").first()).toBeVisible();
  await expect(page.getByText("Happening now")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Clock in for the evening shift" })).toBeVisible();
  await expect(page.getByText(/Later · Evening walk/)).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-31T03:49:00.000Z"));
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByText("10:49 PM").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Good night, Alex" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "All clear for tonight" })).toBeVisible();
});

test("today rolls over to the next morning after the app resumes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-31T03:49:00.000Z") });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByText("10:49 PM").first()).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-31T13:10:00.000Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await expect(page.getByRole("heading", { name: "Good morning, Alex" })).toBeVisible();
  await expect(page.getByText(/Thu · Dec 31/)).toBeVisible();
  await expect(page.getByText("8:10 AM").first()).toBeVisible();
});

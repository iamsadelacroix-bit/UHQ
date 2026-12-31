import { expect, test } from "@playwright/test";
import { openAccount } from "./account";

test.skip(!process.env.LIFEHQ_PROD, "saving to an account needs a signed-in account");
// The offline helper fetches on its own, out of reach of the stand-in answers below.
test.use({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });

test("a big linked calendar is saved to the account and fully removed again", async ({ page }) => {
  const day = (add: number) => new Date(Date.now() + add * 86400000).toLocaleDateString("en-CA");
  const events = Array.from({ length: 400 }, (_, index) => ({ uid: `big@${index}`, title: `Linked plan ${index}`, date: day(index % 100), start: "09:00", end: "09:30", location: "" }));
  await page.route("**/api/calendar/ical", (route) => route.fulfill({ json: { name: "Big", events } }));
  await openAccount(page);
  await page.goto("/planner");
  const connect = page.getByRole("button", { name: /Connect calendar|Connect iPhone/ });
  const linked = page.getByRole("button", { name: /^Big · Updated/ });
  await expect(connect.or(linked)).toBeVisible();
  // A run that stopped halfway leaves its calendar on the test account.
  if (await linked.isVisible()) {
    await linked.click();
    await page.getByRole("button", { name: "Remove Big" }).click();
    await page.getByRole("button", { name: "Yes, remove" }).click();
    await page.getByRole("button", { name: "Close" }).click();
  }
  await connect.click();
  await page.getByRole("button", { name: "iPhone or iCloud" }).click();
  await page.getByLabel("Calendar link").fill("webcal://calendar.example/big.ics");
  const saved = page.waitForResponse((response) => response.url().includes("/api/data") && response.request().method() !== "GET");
  await page.getByRole("dialog").getByRole("button", { name: "Connect calendar" }).click();
  expect((await saved).ok()).toBe(true);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("button", { name: "Open Linked plan 0", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Big · Updated/ }).click();
  await page.getByRole("button", { name: "Remove Big" }).click();
  const removed = page.waitForResponse((response) => response.url().includes("/api/data") && response.request().method() !== "GET");
  await page.getByRole("button", { name: "Yes, remove" }).click();
  expect((await removed).ok()).toBe(true);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("heading", { name: "Planner" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Connect calendar|Connect iPhone/ })).toBeVisible();
  await expect(page.getByText(/Linked plan/)).toHaveCount(0);
});

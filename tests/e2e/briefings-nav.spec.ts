import { expect, test } from "@playwright/test";

async function demo(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

test("desktop sidebar keeps Briefings in Daily, directly under Today", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await demo(page);
  const daily = page.locator(".app-sidebar").getByText("Daily", { exact: true }).locator("..");
  const labels = await daily.locator(".nav-item").allTextContents();
  expect(labels[0]).toContain("Today");
  expect(labels[1]).toContain("Briefings");
  await daily.getByRole("link", { name: "Briefings" }).click();
  await expect(page.getByRole("heading", { name: "Briefings" })).toBeVisible();
});

test("Today shows the latest briefing and iPhone can open it from Today", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demo(page);
  await page.goto("/briefings");
  await page.getByRole("button", { name: "Morning", exact: true }).click();
  await expect(page.getByText(/Good morning, Alex\. Here is /)).toBeVisible();
  await page.goto("/today");
  const card = page.getByRole("region", { name: "Latest briefing" });
  await expect(card).toBeVisible();
  await expect(card.getByText(/Good morning, Alex/)).toBeVisible();
  await card.getByRole("link", { name: "Read full briefing" }).click();
  await expect(page).toHaveURL(/\/briefings/);
  await expect(page.getByRole("heading", { name: "Briefings" })).toBeVisible();
});

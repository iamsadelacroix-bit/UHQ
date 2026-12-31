import { expect, test } from "@playwright/test";

test("demo mode covers the main hubs and a create flow", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByText("Demo mode").or(page.getByRole("button", { name: "Continue in demo" }))).toBeVisible();
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
  await expect(page.getByText("Demo · sample data stays on this device")).toBeVisible();

  await page.goto("/planner");
  await expect(page.getByRole("heading", { name: "Planner" })).toBeVisible();
  await page.getByRole("button", { name: "Add task" }).first().click();
  await page.getByLabel("Title").fill("Playwright task");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Playwright task").first()).toBeVisible();

  await page.goto("/money");
  await expect(page.getByRole("heading", { name: "Money" })).toBeVisible();
  await expect(page.getByText("Safe to spend today")).toBeVisible();

  await page.goto("/wellness");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel("Look").selectOption({ label: "Velvet Midnight" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "midnight");

  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await page.goto("/career");
  await expect(page.getByRole("heading", { name: "Career" })).toBeVisible();
  await page.goto("/documents");
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
  await page.goto("/insights");
  await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
});

test("check-in rejects sleep over 24 hours", async ({ page }) => {
  await page.goto("/wellness");
  await page.getByRole("textbox", { name: "Sleep hours" }).fill("30");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Sleep must be between 0 and 24 hours.")).toBeVisible();
});

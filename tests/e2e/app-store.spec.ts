import { expect, test } from "@playwright/test";

test("legal pages are public and linked from sign-in", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("link", { name: "Privacy Policy" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Terms of Use" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Support" })).toBeVisible();

  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();
  await expect(page.getByText("Last updated December 31, 2026")).toBeVisible();
  await expect(page.getByText(/not directed at children under 13/)).toBeVisible();
  await expect(page.getByText(/Supabase/)).toBeVisible();
  await expect(page.getByText(/Groq/)).toBeVisible();
  await expect(page.getByText(/PostHog/)).toBeVisible();

  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Terms of Use" })).toBeVisible();
  await expect(page.getByText(/not medical, financial, or legal advice/)).toBeVisible();

  await page.goto("/support");
  await expect(page.getByRole("heading", { name: "Support" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Put Life HQ on your computer" })).toBeVisible();
  await expect(page.getByText(/988/)).toBeVisible();
});

test("join requires agreement and coach is labeled AI", async ({ page }) => {
  await page.goto("/sign-up");
  await expect(page.getByRole("button", { name: "Create account" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /Terms of Use and the Privacy Policy/ }).check();
  await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled();

  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await page.waitForURL(/\/today/);
  await page.goto("/coach");
  await expect(page.getByRole("heading", { name: "Life Coach" })).toBeVisible();
  await expect(page.getByText(/AI coach/i).first()).toBeVisible();
  const understand = page.getByRole("button", { name: "I understand" });
  if (await understand.isVisible().catch(() => false)) await understand.click();
  await page.getByLabel("Message").fill("I want to die");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/call or text 988/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Report this reply" }).last().click();
  await page.getByLabel("What was wrong?").fill("Please review this reply");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Report saved on this device.")).toBeVisible();
});

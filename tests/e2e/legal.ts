import { expect, type Page } from "@playwright/test";

export async function dismissWelcomeTour(page: Page) {
  const tour = page.getByRole("dialog", { name: /Welcome to Life HQ|Start with Today|Keep the day kind|Make it yours/ });
  if (await tour.isVisible().catch(() => false)) {
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(tour).toHaveCount(0);
  }
}

export async function acceptLegalIfNeeded(page: Page) {
  await expect(page.getByText("Opening Life HQ…")).toHaveCount(0, { timeout: 20000 });
  const review = page.getByRole("heading", { name: "Please review" });
  const setup = page.getByRole("heading", { name: "Set up Life HQ" });
  const today = page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)|Today|Welcome/ });
  await expect(review.or(setup).or(today)).toBeVisible({ timeout: 20000 });
  // The agreement check finishes just after the first screen paints, and may switch to "Please review".
  const consent = await page.request.get("/api/consent");
  if (consent.ok() && !(await consent.json()).current) await expect(review).toBeVisible({ timeout: 20000 });
  if (await review.isVisible().catch(() => false)) {
    await page.getByRole("checkbox", { name: /Terms of Use/ }).check();
    await page.getByRole("checkbox", { name: /Privacy Policy/ }).check();
    await page.getByRole("button", { name: "Agree and continue" }).click();
    await page.waitForURL(/\/(setup|today)/, { timeout: 20000 });
  }
  await dismissWelcomeTour(page);
}

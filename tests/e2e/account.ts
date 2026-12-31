import { expect, type Page } from "@playwright/test";
import { dismissWelcomeTour } from "./legal";

/** Signs the test owner in and gets past agreement, setup, and the tour, ending on Today. */
export async function openAccount(page: Page) {
  page.setDefaultTimeout(15000);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(process.env.OWNER_EMAIL ?? "owner@example.com");
  await page.getByLabel("Password").fill(process.env.OWNER_PASSWORD ?? "owner-pass-123");
  // The app asks whether the current terms were agreed to before it settles on a screen.
  const agreed = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.getByRole("button", { name: "Sign in" }).click();
  const { current } = await (await agreed).json();
  if (!current) {
    await page.waitForURL(/\/consent/);
    await page.getByRole("checkbox", { name: /Terms of Use/ }).check();
    await page.getByRole("checkbox", { name: /Privacy Policy/ }).check();
    await page.getByRole("button", { name: "Agree and continue" }).click();
    await page.waitForURL(/\/(setup|today)/);
  }
  const setup = page.getByRole("heading", { name: "Set up Life HQ" });
  await expect(setup.or(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }))).toBeVisible({ timeout: 15000 });
  if (await setup.isVisible()) {
    for (const step of ["Look", "Hubs", "Finish"]) {
      await page.getByRole("button", { name: "Skip for now" }).click();
      await expect(page.getByText(`: ${step}.`)).toBeVisible();
    }
    await page.getByRole("button", { name: "Finish" }).click();
    await page.waitForURL(/\/today/);
  }
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ })).toBeVisible({ timeout: 15000 });
  await dismissWelcomeTour(page);
}

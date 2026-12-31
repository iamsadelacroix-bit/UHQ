import { expect, test, type Page } from "@playwright/test";
import { openAccount } from "./account";

test.skip(!process.env.LIFEHQ_PROD, "bank connections need a real account; the bank itself is scripts/fake-plaid.cjs");
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
test.setTimeout(90000);

async function openMoney(page: Page, publicToken: string) {
  await page.route("https://cdn.plaid.com/**", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `window.Plaid = { create: (o) => ({ open: () => setTimeout(() => o.onSuccess(${JSON.stringify(publicToken)}, { institution: { name: "Test Bank" } }), 50) }) };`,
  }));
  await openAccount(page);
  await page.goto("/money");
}

async function disconnect(page: Page) {
  await page.getByRole("button", { name: "Disconnect Test Bank" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(page.getByText("Test Bank is disconnected.")).toBeVisible();
}

test("connects a bank, fills in money, and disconnects", async ({ page }) => {
  await openMoney(page, "good");
  await page.getByRole("button", { name: "Connect your bank" }).click();
  await expect(page.getByText(/^Updated [^.]*\. New activity comes in by itself\.$/)).toBeVisible();
  await expect(page.getByText("Everyday Checking ··4321")).toBeVisible();
  await page.goto("/money/transactions");
  await expect(page.getByText("Corner Cafe").first()).toBeVisible();
  await page.goto("/money");
  await disconnect(page);
  await expect(page.getByText("Everyday Checking ··4321")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Connect your bank" })).toBeVisible();
  await page.goto("/money/transactions");
  await expect(page.getByText("Corner Cafe").first()).toBeVisible();
});

test("asks to sign in again when the bank wants it", async ({ page }) => {
  await openMoney(page, "needs-login");
  await page.getByRole("button", { name: "Connect your bank" }).click();
  await expect(page.getByText("Your bank wants you to sign in again.")).toBeVisible();
  await page.getByRole("button", { name: "Sign in again" }).click();
  await expect(page.getByText(/^Updated [^.]*\. New activity comes in by itself\.$/)).toBeVisible();
  await expect(page.getByText("Your bank wants you to sign in again.")).toHaveCount(0);
  await disconnect(page);
});

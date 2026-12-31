import { expect, test, type Page } from "@playwright/test";
import { confirmationLink, confirmEmailPage } from "./confirm";
import { acceptLegalIfNeeded, dismissWelcomeTour } from "./legal";

const shim = process.env.LIFEHQ_SUPABASE_URL ?? "http://127.0.0.1:54322";
const service = process.env.LIFEHQ_SERVICE_KEY ?? "lifehq-service-key";
const mail = process.env.LIFEHQ_MAIL_URL ?? "http://127.0.0.1:3456";

test.skip(!process.env.LIFEHQ_PROD, "verification UX runs only against the local Supabase stand-in");
test.setTimeout(180000);

async function signUp(page: Page, email: string, password: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("checkbox", { name: /Terms of Use and the Privacy Policy/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
}

test("sign-up success screen, loading state, resend cooldown, and unconfirmed sign-in", async ({ page }) => {
  const email = `verify-${Date.now()}@example.com`;
  const password = "member-pass-123";
  await page.route("**/api/auth/signup", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("checkbox", { name: /Terms of Use and the Privacy Policy/ }).check();
  const submit = page.getByRole("button", { name: "Create account" });
  await submit.click();
  await expect(page.getByRole("button", { name: "Sending…" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Verification email sent!" })).toBeVisible();
  await expect(page.getByText(`We sent a link to ${email}. Tap it to finish setting up your account.`)).toBeVisible();
  await expect(page.getByText(/noreply@uheadquarters.com/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Gmail" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Wrong email? Start over" })).toBeVisible();
  await expect(page.locator("[aria-live='polite']")).toContainText("Verification email sent!");
  const resend = page.getByRole("button", { name: /Resend email/ });
  await expect(resend).toBeDisabled();
  await expect(resend).toHaveText(/Resend email \(\d+s\)/);
  await expect(resend).toBeEnabled({ timeout: 65000 });
  await resend.click();
  await expect(page.getByText("If this email still needs verification, a new link was sent.")).toBeVisible();

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Please verify your email first.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Resend email" })).toBeVisible();
});

test("verified landing, first-run tour, and welcome email sent once", async ({ page, request }) => {
  const email = `welcome-${Date.now()}@example.com`;
  const password = "member-pass-123";
  await signUp(page, email, password);
  await expect(page.getByRole("heading", { name: "Verification email sent!" })).toBeVisible();
  await confirmEmailPage(page, email);
  await expect(page.getByRole("heading", { name: "Email verified — your account is ready! 🎉" })).toBeVisible();
  await page.getByRole("button", { name: "Let's go" }).click();
  await acceptLegalIfNeeded(page);
  const setup = page.getByRole("heading", { name: "Set up Life HQ" });
  if (await setup.isVisible().catch(() => false)) {
    await page.getByRole("button", { name: "Skip for now" }).click();
    await page.getByRole("button", { name: "Skip for now" }).click();
    await page.getByRole("button", { name: "Skip for now" }).click();
    await page.getByRole("button", { name: "Finish" }).click();
  }
  await page.waitForURL(/\/today/, { timeout: 20000 });
  await expect(page.getByRole("dialog", { name: "Welcome to Life HQ" })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "Start with Today" })).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to Life HQ" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  if (process.env.RESEND_API_KEY) {
    await expect.poll(async () => {
      const sent = await request.get(`${mail}/sent?email=${encodeURIComponent(email)}`);
      return (await sent.json()).count as number;
    }).toBe(1);
    await page.goto("/settings");
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/today/, { timeout: 20000 });
    await dismissWelcomeTour(page);
    const again = await request.get(`${mail}/sent?email=${encodeURIComponent(email)}`);
    expect((await again.json()).count).toBe(1);
  }
});

test("expired confirmation link offers a friendly resend", async ({ page, request }) => {
  const email = `expired-${Date.now()}@example.com`;
  await signUp(page, email, "member-pass-123");
  await expect(page.getByRole("heading", { name: "Verification email sent!" })).toBeVisible();
  const expired = await request.post(`${shim}/test/confirm`, {
    headers: { Authorization: `Bearer ${service}` },
    data: { email, expire: true },
  });
  expect(expired.ok()).toBeTruthy();
  const link = await confirmationLink(request, email);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "This link did not work" })).toBeVisible();
  await expect(page.getByText(/missing, expired, or already used/)).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Resend email" }).click();
  await expect(page.getByText("If this email still needs verification, a new link was sent.")).toBeVisible();
});

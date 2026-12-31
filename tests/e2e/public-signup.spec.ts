import { expect, test, type Page } from "@playwright/test";
import { confirmEmail, confirmEmailPage } from "./confirm";
import { acceptLegalIfNeeded, dismissWelcomeTour } from "./legal";

const ownerEmail = process.env.OWNER_EMAIL ?? "owner@example.com";
const ownerPassword = process.env.OWNER_PASSWORD ?? "owner-pass-123";

test.skip(!process.env.LIFEHQ_PROD, "public sign-up runs only against the local Supabase stand-in");
test.setTimeout(180000);

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function finishSetup(page: Page, name: string) {
  await acceptLegalIfNeeded(page);
  await expect(page.getByText("Opening Life HQ…")).toHaveCount(0, { timeout: 20000 });
  const setup = page.getByRole("heading", { name: "Set up Life HQ" });
  const today = page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ });
  await expect(setup.or(today)).toBeVisible({ timeout: 20000 });
  if (await setup.isVisible().catch(() => false)) {
    await page.getByLabel("Name to greet").fill(name);
    for (const step of ["Look", "Hubs", "Finish"]) {
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.getByText(`: ${step}.`)).toBeVisible();
    }
    await page.getByRole("button", { name: "Finish" }).click();
  }
  await page.waitForURL(/\/today/, { timeout: 20000 });
  await dismissWelcomeTour(page);
}

test("captcha stays off when Turnstile keys are absent", async ({ page }) => {
  await page.goto("/sign-up");
  await expect(page.getByRole("heading", { name: "Create your Life HQ" })).toBeVisible();
  await expect(page.locator("[data-turnstile]")).toHaveCount(0);
  await page.goto("/sign-in");
  await expect(page.locator("[data-turnstile]")).toHaveCount(0);
  await page.goto("/forgot");
  await expect(page.locator("[data-turnstile]")).toHaveCount(0);
  await page.goto("/join");
  await expect(page).toHaveURL(/\/sign-up/);
});

test("public sign-up needs confirmation and starts empty", async ({ page }) => {
  const stamp = Date.now();
  const email = `public-${stamp}@example.com`;
  const password = "member-pass-123";

  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("checkbox", { name: /Terms of Use and the Privacy Policy/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Verification email sent!" })).toBeVisible();

  await signIn(page, email, password);
  await expect(page.getByText("Please verify your email first.")).toBeVisible();

  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("checkbox", { name: /Terms of Use and the Privacy Policy/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/already registered|Could not create|Verification email sent/)).toBeVisible();

  const fresh = `fresh-${stamp}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(fresh);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("checkbox", { name: /Terms of Use and the Privacy Policy/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Verification email sent!" })).toBeVisible();
  await confirmEmailPage(page, fresh);
  await expect(page.getByRole("heading", { name: "Email verified — your account is ready! 🎉" })).toBeVisible();
  await page.getByRole("button", { name: "Let's go" }).click();
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page, "Fresh");
  const data = await page.request.get("/api/data");
  expect(data.ok()).toBeTruthy();
  const payload = await data.json();
  expect(payload.tasks ?? []).toEqual([]);
  expect(payload.settings?.display_name ?? "").toBe("Fresh");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Family" })).toHaveCount(0);
});

test("two strangers stay isolated from each other and from the admin", async ({ page, request, browser }) => {
  const stamp = Date.now();
  const first = { email: `one-${stamp}@example.com`, password: "member-pass-123", name: "One" };
  const second = { email: `two-${stamp}@example.com`, password: "member-pass-456", name: "Two" };

  for (const person of [first, second]) {
    const created = await request.post("/api/auth/signup", { data: { email: person.email, password: person.password, agree: true } });
    expect(created.ok()).toBeTruthy();
    await confirmEmail(request, person.email);
  }

  await signIn(page, first.email, first.password);
  await finishSetup(page, first.name);
  await page.goto("/tasks");
  await page.getByLabel("New task").fill("One private task");
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("One private task")).toBeVisible();
  const firstData = await page.request.get("/api/data");
  const firstTask = (await firstData.json()).tasks.find((task: { title: string }) => task.title === "One private task");
  expect(firstTask).toBeTruthy();

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, second.email, second.password);
  await finishSetup(otherPage, second.name);
  const secondData = await otherPage.request.get("/api/data");
  expect((await secondData.json()).tasks.some((task: { title: string }) => task.title === "One private task")).toBeFalsy();
  await otherPage.request.patch("/api/data", {
    data: { upserts: { tasks: [{ ...firstTask, title: "Stolen" }] }, deletes: { tasks: [firstTask.id] } },
  });
  await other.close();

  await page.goto("/tasks");
  await expect(page.getByText("One private task")).toBeVisible();
  await expect(page.getByText("Stolen")).toHaveCount(0);

  const adminLogin = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminLogin.ok()).toBeTruthy();
  const family = await request.get("/api/family");
  expect(family.ok()).toBeTruthy();
  const listed = await family.json();
  expect((listed.members ?? []).some((member: { email: string }) => member.email === first.email || member.email === second.email)).toBeFalsy();
});

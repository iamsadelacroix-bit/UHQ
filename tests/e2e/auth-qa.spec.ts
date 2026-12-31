import { expect, test, type Page } from "@playwright/test";
import { confirmEmailPage } from "./confirm";
import { acceptLegalIfNeeded, dismissWelcomeTour } from "./legal";

const ownerEmail = process.env.OWNER_EMAIL ?? "owner@example.com";
const ownerPassword = process.env.OWNER_PASSWORD ?? "owner-pass-123";
const shim = process.env.LIFEHQ_SUPABASE_URL ?? "http://127.0.0.1:54322";
const service = process.env.LIFEHQ_SERVICE_KEY ?? "lifehq-service-key";

test.skip(!process.env.LIFEHQ_PROD, "production auth runs only against the local Supabase stand-in");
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
  await expect(page.getByText("Loading your Life HQ…")).toHaveCount(0, { timeout: 20000 });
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
  await expect(page.getByText("Changes are paused until a full load succeeds.")).toHaveCount(0, { timeout: 20000 });
}

async function signOut(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/sign-in/, { timeout: 20000 });
}

test("invite, password, code, reset, and sign-out stay isolated", async ({ page, request, browser }) => {
  const stamp = Date.now();
  const memberA = { email: `maya-${stamp}@example.com`, password: "member-pass-123", name: "Maya" };
  const memberB = { email: `noah-${stamp}@example.com`, password: "member-pass-456", name: "Noah" };

  const wrong = await request.post("/api/auth/password", { data: { email: ownerEmail, password: "wrong-password" } });
  expect(wrong.status()).toBe(401);

  await signIn(page, ownerEmail, "wrong-password");
  await expect(page.getByText("Sign-in didn't finish. Try again.")).toBeVisible();

  const adminLogin = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminLogin.ok()).toBeTruthy();

  for (const member of [memberA, memberB]) {
    const inviteResponse = await request.post("/api/family", { data: { action: "invite", label: member.name } });
    expect(inviteResponse.ok()).toBeTruthy();
    const invite = (await inviteResponse.json()).code as string;
    await page.goto("/sign-up");
    await page.getByLabel("Family invite (optional)").fill(invite);
    await page.getByLabel("Email").fill(member.email);
    await page.getByLabel("Password").fill(member.password);
    await page.getByRole("checkbox", { name: /Terms of Use and the Privacy Policy/ }).check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { name: "Verification email sent!" })).toBeVisible();
    await confirmEmailPage(page, member.email);
    await page.goto("/sign-in");
  }

  await signIn(page, memberA.email, memberA.password);
  await finishSetup(page, memberA.name);
  await page.goto("/tasks");
  await page.getByLabel("New task").fill("Maya private task");
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Maya private task")).toBeVisible();
  await page.goto("/design");
  await page.locator("button.press").filter({ hasText: "Cool Girl Scrapbook" }).click();
  await page.goto("/home");
  await page.getByRole("button", { name: "Edit layout" }).click();
  await page.getByRole("button", { name: "Add stickers" }).click();
  await page.getByRole("button", { name: "Add heart sticker" }).click();
  await signOut(page);

  await signIn(page, memberA.email, memberA.password);
  await page.waitForURL(/\/today/, { timeout: 20000 });
  await expect(page.getByText("Changes are paused until a full load succeeds.")).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "stickers");
  await page.goto("/tasks");
  await expect(page.getByText("Maya private task")).toBeVisible();
  await page.goto("/home");
  await expect(page.locator("[data-sticker-page='home']").locator("svg, img").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Home & Life" })).toBeVisible();
  await signOut(page);

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(memberA.email);
  const firstCodeSend = page.waitForResponse((response) => response.url().includes("/api/auth/otp") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Email me a code" }).click();
  expect((await firstCodeSend).ok()).toBeTruthy();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  const otp = await request.post(`${shim}/test/otp`, {
    headers: { Authorization: `Bearer ${service}` },
    data: { email: memberA.email },
  });
  const code = (await otp.json()).code as string;
  expect(code).toMatch(/^\d{6}$/);
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Use code" }).click();
  await expect(page.getByText("Sign-in didn't finish. Try again.")).toBeVisible();
  await request.post(`${shim}/test/otp`, {
    headers: { Authorization: `Bearer ${service}` },
    data: { email: memberA.email, expire: true },
  });
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Use code" }).click();
  await expect(page.getByText("Sign-in didn't finish. Try again.")).toBeVisible();

  const freshCodeSend = page.waitForResponse((response) => response.url().includes("/api/auth/otp") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Email me a code" }).click();
  expect((await freshCodeSend).ok()).toBeTruthy();
  const fresh = await request.post(`${shim}/test/otp`, {
    headers: { Authorization: `Bearer ${service}` },
    data: { email: memberA.email },
  });
  await page.getByLabel("6-digit code").fill((await fresh.json()).code);
  await page.getByRole("button", { name: "Use code" }).click();
  await page.waitForURL(/\/today/, { timeout: 20000 });
  await signOut(page);

  const members = await request.get("/api/family");
  const listed = await members.json();
  const maya = listed.members.find((item: { email: string }) => item.email === memberA.email);
  const resetResponse = await request.post("/api/family", { data: { action: "reset", user_id: maya.user_id } });
  const resetCode = (await resetResponse.json()).code as string;
  await page.goto("/reset");
  await page.getByLabel("Email").fill(memberA.email);
  await page.getByLabel("Reset code").fill(resetCode);
  await page.getByLabel("New password").fill("member-pass-789");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL(/\/sign-in/, { timeout: 20000 });
  await signIn(page, memberA.email, "member-pass-789");
  await page.waitForURL(/\/today/, { timeout: 20000 });
  await page.goto("/tasks");
  await expect(page.getByText("Maya private task")).toBeVisible();

  const mayaData = await page.request.get("/api/data");
  const mayaPayload = await mayaData.json();
  const mayaTask = mayaPayload.tasks.find((task: { title: string }) => task.title === "Maya private task");

  await signOut(page);
  await signIn(page, memberB.email, memberB.password);
  await finishSetup(page, memberB.name);
  await page.goto("/tasks");
  await expect(page.getByText("Maya private task")).toHaveCount(0);
  await page.request.patch("/api/data", {
    data: { upserts: { tasks: [{ ...mayaTask, title: "Stolen" }] }, deletes: { tasks: [mayaTask.id] } },
  });
  const noahData = await page.request.get("/api/data");
  expect((await noahData.json()).tasks.some((task: { title: string }) => task.title === "Maya private task")).toBeFalsy();

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, memberA.email, "member-pass-789");
  await otherPage.waitForURL(/\/today/, { timeout: 20000 });
  await otherPage.goto("/tasks");
  await expect(otherPage.getByText("Maya private task")).toBeVisible();
  await expect(otherPage.getByText("Stolen")).toHaveCount(0);
  await other.close();

  const bare = await browser.newContext();
  const anon = await bare.request.get("/api/data");
  expect([401, 403]).toContain(anon.status());
  await bare.close();
});

test("production routes open on a phone and a desktop", async ({ page }) => {
  await signIn(page, ownerEmail, ownerPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page, "Alex");
  for (const viewport of [{ width: 393, height: 852 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    for (const path of ["/today", "/planner", "/wellness", "/money", "/home", "/settings", "/design"]) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
    }
  }
});

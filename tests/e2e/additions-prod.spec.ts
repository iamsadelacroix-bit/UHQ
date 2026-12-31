import { expect, test, type Page } from "@playwright/test";
import { confirmEmail } from "./confirm";
import { acceptLegalIfNeeded, dismissWelcomeTour } from "./legal";

const ownerEmail = process.env.OWNER_EMAIL ?? "owner@example.com";
const ownerPassword = process.env.OWNER_PASSWORD ?? "owner-pass-123";
const shim = process.env.LIFEHQ_SUPABASE_URL ?? "http://127.0.0.1:54322";
const service = process.env.LIFEHQ_SERVICE_KEY ?? "lifehq-service-key";

test.skip(!process.env.LIFEHQ_PROD, "production additions run only against the local Supabase stand-in");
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
}

async function signOut(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/sign-in/, { timeout: 20000 });
}

test("forgot password email flow, errors, and admin code fallback", async ({ page, request }) => {
  const stamp = Date.now();
  const email = `reset-${stamp}@example.com`;
  const firstPassword = "member-pass-123";
  const nextPassword = "member-pass-789";

  const adminLogin = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminLogin.ok()).toBeTruthy();
  const inviteResponse = await request.post("/api/family", { data: { action: "invite", label: "Reset" } });
  expect(inviteResponse.ok()).toBeTruthy();
  const invite = (await inviteResponse.json()).code as string;
  const joined = await request.post("/api/auth/signup", { data: { email, password: firstPassword, code: invite, agree: true } });
  expect(joined.ok()).toBeTruthy();
  await confirmEmail(request, email);
  const adminAgain = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminAgain.ok()).toBeTruthy();

  await page.goto("/sign-in");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot password" })).toBeVisible();
  await page.getByRole("button", { name: "Email a reset link" }).click();
  await expect(page.getByText("Enter the email for this account.")).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email a reset link" }).click();
  await expect(page.getByText("If this email has an account, a reset link was sent.")).toBeVisible();

  const recovery = await request.post(`${shim}/test/recovery`, {
    headers: { Authorization: `Bearer ${service}` },
    data: { email },
  });
  expect(recovery.ok()).toBeTruthy();
  const link = new URL((await recovery.json()).link as string);
  expect(link.pathname).toBe("/auth/callback");
  const app = new URL(process.env.LIFEHQ_URL ?? "http://127.0.0.1:3011");
  link.protocol = app.protocol;
  link.host = app.host;
  await page.goto(link.toString());
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await expect(page.getByLabel("New password")).toBeVisible();
  await expect(page.getByText("Both password fields must match.")).toBeVisible();

  await page.getByLabel("New password").fill("short");
  await page.getByLabel("Confirm password").fill("short");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("status")).toHaveText("Use at least 8 characters.");

  await page.getByLabel("New password").fill(nextPassword);
  await page.getByLabel("Confirm password").fill("member-pass-000");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("The two passwords do not match.")).toBeVisible();

  await page.getByLabel("Confirm password").fill(nextPassword);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("Password updated.")).toBeVisible();
  await page.getByRole("link", { name: "Continue to Life HQ" }).click();
  await finishSetup(page, "Reset");
  await signOut(page);
  await signIn(page, email, firstPassword);
  await expect(page.getByText("Sign-in didn't finish. Try again.")).toBeVisible();
  await signIn(page, email, nextPassword);
  await finishSetup(page, "Reset");
  await signOut(page);

  await page.goto("/auth/callback?code=not-a-real-code&next=/update-password");
  await expect(page.getByText("This reset link is missing, expired, or was opened in a different browser.")).toBeVisible();

  const members = await request.get("/api/family");
  const listed = await members.json();
  const member = listed.members.find((item: { email: string }) => item.email === email);
  const resetResponse = await request.post("/api/family", { data: { action: "reset", user_id: member.user_id } });
  const resetCode = (await resetResponse.json()).code as string;
  await page.goto("/reset");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Reset code").fill(resetCode);
  await page.getByLabel("New password").fill(firstPassword);
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL(/\/sign-in/, { timeout: 20000 });
  await signIn(page, email, firstPassword);
  await page.waitForURL(/\/today/, { timeout: 20000 });
});

test("export and restore stay on the signed-in account", async ({ page, request, browser }) => {
  const stamp = Date.now();
  const ownerTask = `Owner export ${stamp}`;
  const memberTask = `Member export ${stamp}`;
  const memberEmail = `backup-${stamp}@example.com`;
  const memberPassword = "member-pass-123";

  const anonymous = await request.get("/api/account/export?kind=json");
  expect(anonymous.status()).toBe(401);
  const keepaliveDenied = await request.get("/api/cron/keepalive");
  expect(keepaliveDenied.status()).toBe(401);
  const keepalive = await request.get("/api/cron/keepalive", { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  expect(keepalive.ok()).toBeTruthy();
  expect(await keepalive.json()).toEqual({ ok: true });

  await signIn(page, ownerEmail, ownerPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page, "Alex");
  const ownerCreate = await page.request.patch("/api/data", {
    data: {
      upserts: {
        tasks: [{
          id: `owner-${stamp}`, title: ownerTask, notes: "", date: null, start: null, end: null,
          priority_rank: null, done: false, hub_tag: null, repeat_rule: "none", due_date: null,
          completed_at: null, updated_at: new Date().toISOString(),
        }],
      },
      deletes: {},
    },
  });
  expect(ownerCreate.ok()).toBeTruthy();

  const ownerExport = await page.request.get("/api/account/export?kind=json");
  expect(ownerExport.ok()).toBeTruthy();
  const ownerBackup = await ownerExport.json();
  expect(ownerBackup.app).toBe("life-hq");
  expect(JSON.stringify(ownerBackup)).toContain(ownerTask);
  expect(JSON.stringify(ownerBackup)).not.toMatch(/"user_id"/);

  const money = await page.request.get("/api/account/export?kind=money");
  expect(money.ok()).toBeTruthy();
  expect(await money.text()).toContain("record_type");
  const trackers = await page.request.get("/api/account/export?kind=trackers");
  expect(trackers.ok()).toBeTruthy();

  const badRestore = await page.request.post("/api/account/restore", {
    headers: { "Content-Type": "application/json" },
    data: "{nope",
  });
  expect(badRestore.status()).toBe(400);

  await page.request.patch("/api/data", {
    data: { upserts: {}, deletes: { tasks: [`owner-${stamp}`] } },
  });
  const gone = await page.request.get("/api/data");
  expect((await gone.json()).tasks.some((task: { title: string }) => task.title === ownerTask)).toBeFalsy();

  const restored = await page.request.post("/api/account/restore", {
    headers: { "Content-Type": "application/json" },
    data: ownerBackup,
  });
  expect(restored.ok()).toBeTruthy();
  const restoredAgain = await page.request.post("/api/account/restore", {
    headers: { "Content-Type": "application/json" },
    data: ownerBackup,
  });
  expect(restoredAgain.ok()).toBeTruthy();
  const after = await page.request.get("/api/data");
  const afterPayload = await after.json();
  expect(afterPayload.tasks.filter((task: { title: string }) => task.title === ownerTask)).toHaveLength(1);

  await signOut(page);

  const adminLogin = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminLogin.ok()).toBeTruthy();
  const inviteResponse = await request.post("/api/family", { data: { action: "invite", label: "Backup" } });
  const invite = (await inviteResponse.json()).code as string;
  const joined = await request.post("/api/auth/signup", { data: { email: memberEmail, password: memberPassword, code: invite, agree: true } });
  expect(joined.ok()).toBeTruthy();
  await confirmEmail(request, memberEmail);
  const adminBack = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminBack.ok()).toBeTruthy();

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, memberEmail, memberPassword);
  await finishSetup(otherPage, "Backup");
  await otherPage.request.patch("/api/data", {
    data: {
      upserts: {
        tasks: [{
          id: `member-${stamp}`, title: memberTask, notes: "", date: null, start: null, end: null,
          priority_rank: null, done: false, hub_tag: null, repeat_rule: "none", due_date: null,
          completed_at: null, updated_at: new Date().toISOString(),
        }],
      },
      deletes: {},
    },
  });
  const memberExport = await otherPage.request.get("/api/account/export?kind=json");
  const memberBackup = await memberExport.json();
  expect(JSON.stringify(memberBackup)).toContain(memberTask);
  expect(JSON.stringify(memberBackup)).not.toContain(ownerTask);

  const memberRestore = await otherPage.request.post("/api/account/restore", {
    headers: { "Content-Type": "application/json" },
    data: memberBackup,
  });
  expect(memberRestore.ok()).toBeTruthy();
  const memberData = await otherPage.request.get("/api/data");
  const memberPayload = await memberData.json();
  expect(memberPayload.tasks.some((task: { title: string }) => task.title === memberTask)).toBeTruthy();
  expect(memberPayload.tasks.some((task: { title: string }) => task.title === ownerTask)).toBeFalsy();
  await other.close();

  await signIn(page, ownerEmail, ownerPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page, "Alex");
  const ownerAgain = await page.request.get("/api/data");
  expect((await ownerAgain.json()).tasks.some((task: { title: string }) => task.title === memberTask)).toBeFalsy();
});

test("consent, public legal pages, and account deletion", async ({ page, request }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Terms of Use" })).toBeVisible();
  await page.goto("/support");
  await expect(page.getByRole("heading", { name: "Support" })).toBeVisible();

  const stamp = Date.now();
  const email = `delete-${stamp}@example.com`;
  const password = "member-pass-123";
  const adminLogin = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminLogin.ok()).toBeTruthy();
  const refused = await request.post("/api/auth/signup", { data: { email, password, code: "nope", agree: true } });
  expect(refused.status()).toBe(403);
  const inviteResponse = await request.post("/api/family", { data: { action: "invite", label: "Delete" } });
  const invite = (await inviteResponse.json()).code as string;
  const joined = await request.post("/api/auth/signup", { data: { email, password, code: invite, agree: true } });
  expect(joined.ok()).toBeTruthy();
  await confirmEmail(request, email);
  const adminDeleteLogin = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminDeleteLogin.ok()).toBeTruthy();

  const ownerDelete = await request.delete("/api/account");
  expect(ownerDelete.status()).toBe(409);

  await signIn(page, email, password);
  await finishSetup(page, "Delete");
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Privacy Policy" })).toBeVisible();
  await page.getByRole("button", { name: "Delete this account" }).click();
  await expect(page.getByRole("button", { name: "Download JSON backup" }).last()).toBeVisible();
  await page.getByRole("checkbox", { name: /permanently deletes this account/ }).check();
  await page.getByRole("button", { name: "Delete account permanently" }).click();
  await page.waitForURL(/\/sign-in/, { timeout: 20000 });
  await signIn(page, email, password);
  await expect(page.getByText("Sign-in didn't finish. Try again.")).toBeVisible();
});

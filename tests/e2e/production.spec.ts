import { expect, test } from "@playwright/test";
import { confirmEmail } from "./confirm";
import { acceptLegalIfNeeded, dismissWelcomeTour } from "./legal";

const ownerEmail = process.env.OWNER_EMAIL ?? "owner@example.com";
const ownerPassword = process.env.OWNER_PASSWORD ?? "owner-pass-123";
const strangerEmail = process.env.STRANGER_EMAIL ?? "other@example.com";
const strangerPassword = process.env.STRANGER_PASSWORD ?? "other-pass-123";

test.skip(!process.env.LIFEHQ_PROD, "production path runs only against the local Supabase stand-in");
test.setTimeout(120000);

async function signIn(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function finishSetup(page: import("@playwright/test").Page) {
  await acceptLegalIfNeeded(page);
  await expect(page.getByText("Opening Life HQ…")).toHaveCount(0, { timeout: 20000 });
  await expect(page.getByText("Loading your Life HQ…")).toHaveCount(0, { timeout: 20000 });
  const setup = page.getByRole("heading", { name: "Set up Life HQ" });
  const today = page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)|Today|Welcome/ });
  await expect(setup.or(today)).toBeVisible({ timeout: 20000 });
  if (!(await setup.isVisible().catch(() => false))) {
    await dismissWelcomeTour(page);
    return;
  }
  for (const step of ["Look", "Hubs", "Finish"]) {
    await page.getByRole("button", { name: "Skip for now" }).click();
    await expect(page.getByText(`: ${step}.`)).toBeVisible();
  }
  await page.getByRole("button", { name: "Finish" }).click();
  await page.waitForURL(/\/today/, { timeout: 20000 });
  await dismissWelcomeTour(page);
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)|Today|Welcome/ })).toBeVisible();
}

async function signOut(page: import("@playwright/test").Page) {
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/sign-in/, { timeout: 20000 });
}

test("owner can create, edit, delete, and reload a record in every hub", async ({ page }) => {
  const stamp = Date.now();
  const taskName = `Prod task ${stamp}`;
  const editedName = `Prod task edited ${stamp}`;
  const planName = `Prod plan ${stamp}`;
  const debtName = `Prod card ${stamp}`;
  const orgName = `Prod Org ${stamp}`;
  await signIn(page, ownerEmail, ownerPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page);
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)|Today|Welcome/ })).toBeVisible();

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill(taskName);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(taskName)).toBeVisible();
  await page.reload();
  await expect(page.getByText(taskName)).toBeVisible();
  await page.getByRole("button", { name: `Edit ${taskName}` }).click();
  await page.getByLabel("Title").fill(editedName);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(editedName)).toBeVisible();
  await page.reload();
  await expect(page.getByText(editedName)).toBeVisible();

  await page.goto("/planner");
  await page.getByRole("button", { name: "Add task" }).first().click();
  await page.getByLabel("Title").fill(planName);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(planName).first()).toBeVisible();

  await page.goto("/money/debt");
  await page.getByRole("button", { name: /Add debt|Add now/ }).click();
  await page.getByLabel("Who is owed").fill(debtName);
  await page.getByLabel("How much is left").fill("120");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: debtName })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: debtName })).toBeVisible();

  await page.goto("/wellness");
  await page.getByRole("textbox", { name: "Sleep hours" }).fill("7");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Sleep hours" })).toHaveValue("7");

  await page.goto("/career");
  await page.getByRole("button", { name: "Add application" }).click();
  await page.getByLabel("Organization").fill(orgName);
  await page.getByRole("textbox", { name: "Role" }).fill("Clerk");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(orgName)).toBeVisible();

  await page.goto("/insights");
  const question = `Do I spend more after short sleep ${stamp}?`;
  await page.getByLabel("Add a question").fill(question);
  await page.getByRole("button", { name: "Save question" }).click();
  await expect(page.getByText(question)).toBeVisible();

  await page.goto("/briefings");
  await page.getByRole("button", { name: "Morning", exact: true }).click();
  await expect(page.getByText(/Good morning, .+\. Here is /)).toBeVisible();

  await page.goto("/documents");
  const noteName = `note-${stamp}.txt`;
  await page.getByLabel("Upload").setInputFiles({
    name: noteName,
    mimeType: "text/plain",
    buffer: Buffer.from("private note"),
  });
  await expect(page.getByText(noteName, { exact: true })).toBeVisible({ timeout: 15000 });
  const uploaded = await page.request.get("/api/data");
  const uploadedId = (await uploaded.json()).documents.find((item: { name: string }) => item.name === noteName)?.id as string;
  const opened = await page.request.get(`/api/documents/${uploadedId}`);
  expect(opened.ok()).toBeTruthy();
  expect(await opened.text()).toContain("private note");

  await page.goto("/career");
  await page.getByRole("button", { name: "Edit Clerk" }).first().click();
  await page.getByRole("button", { name: "Delete application" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await page.reload();
  await expect(page.getByText(orgName)).toHaveCount(0);

  await page.goto("/tasks");
  await page.getByRole("button", { name: `Edit ${editedName}` }).click();
  await page.getByRole("button", { name: "Delete task" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await page.reload();
  await expect(page.getByText(editedName)).toHaveCount(0);

  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.goto("/money");
  await expect(page.getByRole("heading", { name: "Money" })).toBeVisible();
});

test("import, cron, and a second user", async ({ request, page }) => {
  const denied = await request.post("/api/import", { data: { accounts: [] } });
  expect(denied.status()).toBe(401);

  const login = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(login.ok()).toBeTruthy();
  const createdToken = await request.post("/api/import-token");
  expect(createdToken.ok()).toBeTruthy();
  const importToken = (await createdToken.json()).token as string;

  const bad = await request.post("/api/import", {
    headers: { Authorization: `Bearer ${importToken}` },
    data: { transactions: [{ date: "bad", amount: "x", description: "" }] },
  });
  expect(bad.status()).toBe(400);
  const badBody = await bad.json();
  expect(badBody.failures.length).toBeGreaterThan(0);

  const payload = {
    accounts: [{ name: "Everyday checking", balance: 286.4, as_of: "2026-12-30", institution: "Neighborhood Bank" }],
    transactions: [{ account: "Everyday checking", date: "2026-12-29", description: `Corner market ${Date.now()}`, amount: -28.46, pending: true }],
    events: [{ external_id: "shift-1", title: "Evening shift", date: "2026-12-30", start: "16:00" }],
    bills: [{ name: "Phone", amount: 35, due_date: "2027-01-02" }],
    debts: [{ creditor: "Store card", current_balance: 310, starting_balance: 480 }],
    notes: [{ id: "note-1", kind: "briefing", body: "Imported briefing note." }],
  };
  const first = await request.post("/api/import", {
    headers: { Authorization: `Bearer ${importToken}` },
    data: payload,
  });
  expect(first.ok()).toBeTruthy();
  const second = await request.post("/api/import", {
    headers: { Authorization: `Bearer ${importToken}` },
    data: {
      ...payload,
      transactions: [{ account: "Everyday checking", date: "2026-12-30", description: payload.transactions[0].description, amount: -28.46, pending: false }],
    },
  });
  expect(second.ok()).toBeTruthy();
  const secondBody = await second.json();
  expect(secondBody.accounts.updated).toBe(1);
  expect(secondBody.transactions.updated).toBe(1);

  const cronDenied = await request.get("/api/cron/morning");
  expect(cronDenied.status()).toBe(401);
  const cron = await request.get("/api/cron/morning", { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  expect(cron.ok()).toBeTruthy();

  await signIn(page, strangerEmail, strangerPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page);
  const data = await page.request.get("/api/data");
  expect(data.ok()).toBeTruthy();
  const strangerPayload = await data.json();
  expect(strangerPayload.tasks.some((task: { title: string }) => String(task.title).includes("Prod task"))).toBeFalsy();
});

test("a second account cannot read or change the first account", async ({ request, page }) => {
  const adminLogin = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminLogin.ok()).toBeTruthy();

  const memberEmail = `sam-${Date.now()}@example.com`;
  const memberPassword = "member-pass-123";
  const joined = await request.post("/api/auth/signup", { data: { email: memberEmail, password: memberPassword, agree: true } });
  expect(joined.ok()).toBeTruthy();
  await confirmEmail(request, memberEmail);
  const adminAgain = await request.post("/api/auth/password", { data: { email: ownerEmail, password: ownerPassword } });
  expect(adminAgain.ok()).toBeTruthy();

  await signIn(page, ownerEmail, ownerPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page);
  await page.goto("/tasks");
  const ownerTaskTitle = `Owner only task ${Date.now()}`;
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill(ownerTaskTitle);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(ownerTaskTitle)).toBeVisible();
  await page.goto("/documents");
  const ownerNote = `owner-note-${Date.now()}.txt`;
  await page.getByLabel("Upload").setInputFiles({
    name: ownerNote,
    mimeType: "text/plain",
    buffer: Buffer.from("private note"),
  });
  await expect(page.getByText(ownerNote, { exact: true })).toBeVisible({ timeout: 15000 });
  const ownerData = await page.request.get("/api/data");
  const ownerPayload = await ownerData.json();
  const ownerTask = ownerPayload.tasks.find((task: { title: string }) => task.title === ownerTaskTitle);
  const ownerDocId = ownerPayload.documents.find((item: { name: string }) => item.name === ownerNote)?.id as string;
  expect(ownerTask).toBeTruthy();
  expect(ownerDocId).toBeTruthy();

  await signOut(page);
  await signIn(page, memberEmail, memberPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page);
  const memberData = await page.request.get("/api/data");
  expect(memberData.ok()).toBeTruthy();
  const memberPayload = await memberData.json();
  expect(memberPayload.tasks.some((task: { title: string }) => task.title === ownerTaskTitle)).toBeFalsy();

  await page.request.patch("/api/data", {
    data: { upserts: { tasks: [{ ...ownerTask, title: "Hijacked" }] }, deletes: { tasks: [ownerTask.id] } },
  });
  const after = await page.request.get("/api/data");
  const afterPayload = await after.json();
  expect(afterPayload.tasks.some((task: { title: string }) => task.title === ownerTaskTitle)).toBeFalsy();

  const memberOpen = await page.request.get(`/api/documents/${ownerDocId}`);
  expect(memberOpen.status()).toBe(404);

  const memberTokenResponse = await page.request.post("/api/import-token");
  expect(memberTokenResponse.ok()).toBeTruthy();
  const memberToken = (await memberTokenResponse.json()).token as string;
  const stolen = await request.post("/api/import", {
    headers: { Authorization: `Bearer ${memberToken}` },
    data: { notes: [{ id: "note-1", kind: "briefing", body: "Member should not overwrite the owner note." }] },
  });
  expect(stolen.ok()).toBeTruthy();
  const memberImport = await request.get("/api/import", { headers: { Authorization: `Bearer ${memberToken}` } });
  expect(memberImport.ok()).toBeTruthy();

  await signOut(page);
  await signIn(page, ownerEmail, ownerPassword);
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await finishSetup(page);
  await page.goto("/tasks");
  await expect(page.getByText(ownerTaskTitle)).toBeVisible();
  await expect(page.getByText("Hijacked")).toHaveCount(0);
  const ownerAgain = await page.request.get("/api/data");
  const ownerAgainPayload = await ownerAgain.json();
  expect(ownerAgainPayload.assistant_notes.some((note: { body: string }) => note.body === "Member should not overwrite the owner note.")).toBeFalsy();
  const ownerFile = await page.request.get(`/api/documents/${ownerDocId}`);
  expect(ownerFile.ok()).toBeTruthy();
  expect(await ownerFile.text()).toContain("private note");
});

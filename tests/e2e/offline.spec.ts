import { expect, test, type Page } from "@playwright/test";
import { acceptLegalIfNeeded, dismissWelcomeTour } from "./legal";

const ownerEmail = process.env.OWNER_EMAIL ?? "owner@example.com";
const ownerPassword = process.env.OWNER_PASSWORD ?? "owner-pass-123";
const greeting = /Good (morning|afternoon|evening|night)/;

test.skip(!process.env.LIFEHQ_PROD, "a real account runs only against the local Supabase stand-in");
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
test.setTimeout(120000);

async function open(page: Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByLabel("Password").fill(ownerPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await acceptLegalIfNeeded(page);
  await expect(page.getByRole("heading", { name: "Set up Life HQ" }).or(page.getByRole("heading", { name: greeting }))).toBeVisible({ timeout: 20000 });
  if (await page.getByRole("heading", { name: "Set up Life HQ" }).isVisible().catch(() => false)) {
    for (const step of ["Look", "Hubs", "Finish"]) {
      await page.getByRole("button", { name: "Skip for now" }).click();
      await expect(page.getByText(`: ${step}.`)).toBeVisible();
    }
    await page.getByRole("button", { name: "Finish" }).click();
    await page.waitForURL(/\/today/, { timeout: 20000 });
  }
  await expect(page.getByRole("heading", { name: greeting })).toBeVisible();
  await dismissWelcomeTour(page);
}

async function pagesKept(page: Page) {
  await expect.poll(() => page.evaluate(async () => Boolean(await caches.match("/__build"))), { timeout: 45000 }).toBe(true);
}

test("opens with no signal, keeps offline edits, and syncs them", async ({ page, context, browser }) => {
  const name = `Offline task ${Date.now()}`;
  await open(page);
  await pagesKept(page);

  await context.setOffline(true);
  await page.goto("/today");
  await expect(page.getByRole("heading", { name: greeting })).toBeVisible();
  await expect(page.getByText("You’re offline. Showing your last saved info.")).toBeVisible();
  await expect(page.getByText("Alex")).toHaveCount(0);
  await expect(page.getByText(/sample data/)).toHaveCount(0);

  await page.getByLabel("Quick add a task").fill(name);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByText(/will sync when you’re back online/)).toBeVisible();

  // Close and reopen while still offline: the edit is still there, on every screen.
  await page.goto("/tasks");
  await expect(page.getByText(name)).toBeVisible();
  await page.goto("/money");
  await expect(page.getByRole("heading", { name: "Money" })).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText(/You’re offline/)).toHaveCount(0, { timeout: 20000 });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lifehq.patch.v1"))).toBeNull();

  const other = await browser.newContext();
  const second = await other.newPage();
  await open(second);
  await second.goto("/tasks");
  await expect(second.getByText(name)).toBeVisible();
  await other.close();
});

test("a failing server never shows sample data, and retries calmly", async ({ page, context }) => {
  const name = `Slow save ${Date.now()}`;
  await open(page);
  let saves = 0;
  await context.route("**/api/mode", (route) => route.fulfill({ status: 429, body: "{}" }));
  await context.route("**/api/data", (route) => {
    if (route.request().method() === "PATCH") saves += 1;
    return route.fulfill({ status: 500, body: "{}" });
  });
  await page.getByLabel("Quick add a task").fill(name);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText(/haven’t reached your account yet/)).toBeVisible();
  await page.waitForTimeout(5000);
  expect(saves).toBeLessThanOrEqual(4);

  await page.reload();
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByText("Alex")).toHaveCount(0);

  await context.unroute("**/api/mode");
  await context.unroute("**/api/data");
  await page.getByRole("button", { name: "Try now" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lifehq.patch.v1")), { timeout: 20000 }).toBeNull();
  await expect(page.getByText(/haven’t reached your account/)).toHaveCount(0);
});

test("a different person on the same phone sees none of the saved copy", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    localStorage.setItem("lifehq.owner.v1", "someone-else");
    const copy = JSON.parse(localStorage.getItem("lifehq.cache.v1")!);
    copy.tasks = [{ ...copy.tasks[0], id: "x", title: "Someone else’s secret", done: false }];
    localStorage.setItem("lifehq.cache.v1", JSON.stringify(copy));
    localStorage.setItem("lifehq.patch.v1", JSON.stringify({ upserts: { tasks: copy.tasks }, deletes: {} }));
  });
  await page.goto("/tasks");
  await expect(page.getByRole("heading", { name: /Tasks/ })).toBeVisible();
  await expect(page.getByText("Someone else’s secret")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("lifehq.patch.v1"))).toBeNull();
});

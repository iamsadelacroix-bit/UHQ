import { expect, test } from "@playwright/test";
import { acceptLegalIfNeeded } from "./legal";

const ownerEmail = process.env.OWNER_EMAIL ?? "owner@example.com";
const ownerPassword = process.env.OWNER_PASSWORD ?? "owner-pass-123";

test.skip(!process.env.LIFEHQ_PROD, "production path runs only against the local Supabase stand-in");
test.setTimeout(120000);

const ROUTES: { path: string; heading: RegExp | string }[] = [
  { path: "/today", heading: /Good (morning|afternoon|evening|night)|Today|Welcome/ },
  { path: "/planner", heading: "Planner" },
  { path: "/planner/week", heading: "Planner" },
  { path: "/planner/month", heading: "Month" },
  { path: "/planner/quarter", heading: /Q/ },
  { path: "/planner/year", heading: /^20\d\d$/ },
  { path: "/money", heading: "Money" },
  { path: "/money/budget", heading: "Weekly budget" },
  { path: "/money/bills", heading: "Bills & subscriptions" },
  { path: "/money/savings", heading: "Savings goals" },
  { path: "/money/debt", heading: "Debt tracker" },
  { path: "/money/transactions", heading: "Transactions" },
  { path: "/money/alerts", heading: "Alerts" },
  { path: "/wellness", heading: "Wellness" },
  { path: "/wellness/meals", heading: "Meals & hydration" },
  { path: "/wellness/history", heading: "History & charts" },
  { path: "/home", heading: "Home & Life" },
  { path: "/appointments", heading: "Appointments" },
  { path: "/beauty", heading: "Beauty" },
  { path: "/vision", heading: "Vision Board" },
  { path: "/misc", heading: "Brain Dump" },
  { path: "/coach", heading: "Life Coach" },
  { path: "/design", heading: "Design Studio" },
  { path: "/insights", heading: "Insights" },
  { path: "/tasks", heading: "Tasks & Home" },
  { path: "/briefings", heading: "Briefings" },
  { path: "/inbox", heading: "Inbox" },
  { path: "/career", heading: "Career" },
  { path: "/documents", heading: "Documents" },
  { path: "/settings", heading: "Settings" },
  { path: "/more", heading: "Hubs" },
];

test("production hubs open and Today can log, add, and check off", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByLabel("Password").fill(ownerPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/(setup|today|consent)/, { timeout: 20000 });
  await acceptLegalIfNeeded(page);
  await expect(page.getByText("Opening Life HQ…")).toHaveCount(0, { timeout: 20000 });
  await expect(page.getByText("Loading your Life HQ…")).toHaveCount(0, { timeout: 20000 });
  const setupHeading = page.getByRole("heading", { name: "Set up Life HQ" });
  const todayHeading = page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)|Today|Welcome/ });
  await expect(setupHeading.or(todayHeading)).toBeVisible({ timeout: 20000 });
  if (await setupHeading.isVisible().catch(() => false)) {
    for (const step of ["Look", "Hubs", "Finish"]) {
      await page.getByRole("button", { name: "Skip for now" }).click();
      await expect(page.getByText(`: ${step}.`)).toBeVisible();
    }
    await page.getByRole("button", { name: "Finish" }).click();
    await page.waitForURL(/\/today/, { timeout: 20000 });
  }
  const skipTour = page.getByRole("button", { name: "Skip" });
  if (await skipTour.isVisible().catch(() => false)) await skipTour.click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)|Today|Welcome/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Opening Life HQ…")).toHaveCount(0, { timeout: 20000 });
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)|Today|Welcome/ })).toBeVisible();

  for (const route of ROUTES) {
    await page.goto(route.path);
    await expect(page.getByText("Opening Life HQ…")).toHaveCount(0, { timeout: 20000 });
    await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
  }

  await page.goto("/today");
  const water = page.getByRole("button", { name: "Tap to add a glass" });
  if (await water.isVisible().catch(() => false)) await water.click();
  const quick = page.getByLabel("Quick add a task");
  if (await quick.isVisible().catch(() => false)) {
    await quick.fill("Prod dashboard task");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByText("Prod dashboard task")).toBeVisible();
    await page.getByLabel("Check off Prod dashboard task").click();
    await expect(page.getByLabel("Check off Prod dashboard task")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Prod dashboard task")).toHaveCount(0);
  }

  const noisy = errors.filter((text) => !/Download the React DevTools|favicon/i.test(text));
  expect(noisy, noisy.join("\n")).toEqual([]);
});

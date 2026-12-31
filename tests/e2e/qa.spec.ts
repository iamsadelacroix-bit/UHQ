import { expect, test } from "@playwright/test";

const ROUTES: { path: string; heading: RegExp | string }[] = [
  { path: "/today", heading: /Good (morning|afternoon|evening|night), Alex/ },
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

test("every demo screen opens without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();

  for (const route of ROUTES) {
    await page.goto(route.path);
    await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
  }

  const noisy = errors.filter((text) => !/Download the React DevTools|favicon/i.test(text));
  expect(noisy, noisy.join("\n")).toEqual([]);
});

test("today stays interactive and the first load is usable", async ({ page }) => {
  const started = Date.now();
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
  const readyMs = Date.now() - started;
  expect(readyMs).toBeLessThan(8000);

  await page.getByRole("button", { name: "Tap to add a glass" }).click();
  await page.getByLabel("Quick add a task").fill("QA dashboard task");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("QA dashboard task")).toBeVisible();
  await page.getByLabel("Check off QA dashboard task").click();
  await expect(page.getByLabel("Check off QA dashboard task")).toHaveCount(0);
});

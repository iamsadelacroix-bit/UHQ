import { expect, test, type Page } from "@playwright/test";

const ROUTES: { path: string; heading: RegExp | string }[] = [
  { path: "/today", heading: /Good (morning|afternoon|evening|night), Alex/ },
  { path: "/planner", heading: "Planner" },
  { path: "/planner/week", heading: "Planner" },
  { path: "/planner/month", heading: "Month" },
  { path: "/planner/quarter", heading: /Q/ },
  { path: "/planner/year", heading: "2026" },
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

const THEMES = ["Atelier Tiffany", "Velvet Midnight", "Cool Girl Scrapbook"] as const;
const LOOKS = { "Atelier Tiffany": "atelier", "Velvet Midnight": "midnight", "Cool Girl Scrapbook": "stickers" } as const;

async function enterDemo(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

async function setTheme(page: Page, name: typeof THEMES[number]) {
  await page.goto("/design");
  await page.locator("button.press").filter({ hasText: name }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", LOOKS[name]);
}

test.describe("demo screens", () => {
  test.setTimeout(180000);

  for (const viewport of [
    { name: "iphone", width: 393, height: 852 },
    { name: "desktop", width: 1440, height: 900 },
  ]) {
    for (const theme of THEMES) {
      test(`${viewport.name} ${theme} opens every main screen`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await enterDemo(page);
        await setTheme(page, theme);
        for (const route of ROUTES) {
          await page.goto(route.path);
          await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
        }
      });
    }
  }
});

test("today, planner, wellness, money, and hubs stay interactive", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await enterDemo(page);

  await page.getByRole("button", { name: "Tap to add a glass" }).click();
  await expect(page.getByText(/Water 6\/8/)).toBeVisible();
  await page.getByRole("button", { name: "Log mood" }).click();
  await page.getByRole("button", { name: "Radiant" }).click();
  await expect(page.getByText("Mood Radiant")).toBeVisible();
  await page.getByRole("button", { name: "Log a meal" }).click();
  await page.getByLabel("What you ate").fill("Salmon and rice");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".today-log-row").filter({ hasText: "Salmon and rice" })).toBeVisible();
  await page.getByRole("button", { name: "Log a spend" }).click();
  await page.getByRole("dialog").getByLabel("Amount").fill("6.50");
  await page.getByRole("dialog").getByLabel("What it was").fill("Tea");
  await page.getByRole("button", { name: "Save spend" }).click();
  await expect(page.getByText(/Logged/)).toBeVisible();
  await page.getByLabel("Check off Evening walk").click();
  await expect(page.getByLabel("Check off Evening walk")).toHaveAttribute("aria-checked", "true");

  await page.getByRole("button", { name: "Edit layout" }).click();
  await expect(page.getByText(/Drag stickers/)).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();

  await page.goto("/planner/week");
  await page.getByRole("link", { name: "Month" }).click();
  await expect(page.getByRole("heading", { name: "Month" })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();

  await page.goto("/wellness");
  await page.getByRole("button", { name: "Mood 5" }).click();
  await page.getByRole("button", { name: "+1 Glass" }).click();
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("link", { name: "Meals & water" }).click();
  await expect(page.getByRole("heading", { name: "Meals & hydration" })).toBeVisible();

  await page.goto("/money");
  await page.getByRole("button", { name: /Payday|How this is calculated/ }).click();
  await page.getByRole("link", { name: "Budget" }).click();
  await expect(page).toHaveURL(/\/money\/budget/);
  await expect(page.getByRole("heading", { name: "Weekly budget" })).toBeVisible();

  await page.getByRole("button", { name: "Hubs" }).click();
  await expect(page.getByRole("heading", { name: "Where to next?" })).toBeVisible();
  const brainDump = page.getByRole("dialog", { name: "All hubs" }).getByRole("link", { name: "Open brain dump" });
  await expect(brainDump).toBeVisible();
  await brainDump.click();
  await expect(page).toHaveURL(/\/misc/);
  await expect(page.getByRole("heading", { name: "Brain Dump" })).toBeVisible();
});

test("modules can add, edit, and keep records after reload", async ({ page }) => {
  await enterDemo(page);

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill("QA task");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("QA task")).toBeVisible();
  await page.getByRole("button", { name: "Edit QA task" }).click();
  await page.getByLabel("Title").fill("QA task edited");
  await page.getByRole("button", { name: "Save" }).click();
  await page.reload();
  await expect(page.getByText("QA task edited")).toBeVisible();

  await page.goto("/misc");
  await page.getByRole("textbox", { name: "Brain dump" }).fill("QA thought");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("QA thought")).toBeVisible();

  await page.goto("/appointments");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Title").fill("QA appointment");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "QA appointment" }).first()).toBeVisible();

  await page.goto("/career");
  await page.getByRole("button", { name: "Add application" }).click();
  await page.getByLabel("Organization").fill("QA Org");
  await page.getByRole("textbox", { name: "Role" }).fill("Analyst");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("QA Org")).toBeVisible();

  await page.goto("/insights");
  await page.getByLabel("Add a question").fill("Does a walk help?");
  await page.getByRole("button", { name: "Save question" }).click();
  await expect(page.getByText("Does a walk help?")).toBeVisible();

  await page.goto("/money/transactions");
  await page.getByLabel("Import CSV").setInputFiles({
    name: "spend.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("date,description,amount\n2026-12-31,QA cafe,-4.50\n"),
  });
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(page.getByText(/imported/i)).toBeVisible();

  await page.goto("/coach");
  await page.getByLabel("Message").fill("Help me pick three priorities.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/Help me pick three priorities|priorit/i).first()).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel("Display name").fill("Alex");
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Alex");
  await expect(page.getByText("QA task edited")).toHaveCount(0);
  await page.goto("/tasks");
  await expect(page.getByText("QA task edited")).toBeVisible();
});

test("edit mode, stickers, habits, and design studio persist in demo", async ({ page }) => {
  await enterDemo(page);
  await page.goto("/home");
  await page.getByRole("button", { name: "Edit layout" }).click();
  await page.getByRole("button", { name: "Add stickers" }).click();
  await page.getByRole("button", { name: "Suggested placements" }).click();
  await page.getByRole("button", { name: "Add bow sticker" }).click();
  await page.reload();
  await expect(page.locator("[data-sticker-page='home'] button, [data-sticker-page='home'] svg").first()).toBeVisible();

  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/today");
  await page.getByRole("button", { name: "Add a habit" }).click();
  await page.getByLabel("Name").fill("QA stretch");
  await page.getByRole("button", { name: "Save habit" }).click();
  await expect(page.getByText("QA stretch")).toBeVisible();

  await setTheme(page, "Velvet Midnight");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "midnight");
});

test("empty and error states stay usable", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: "Continue in demo" })).toBeVisible();
  await enterDemo(page);
  await page.goto("/wellness");
  await page.getByRole("textbox", { name: "Sleep hours" }).fill("30");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Sleep must be between 0 and 24 hours.")).toBeVisible();

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText(/QA|Laundry|Evening walk|task/i).first()).toBeVisible();
  await expect(page.locator(".empty-state svg path[d*='M62 46']")).toHaveCount(0);
});

test("demo data survives a closed page and a second browser context", async ({ browser }) => {
  const first = await browser.newContext();
  const page = await first.newPage();
  await enterDemo(page);
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill("Across devices");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Across devices")).toBeVisible();
  const storage = await first.storageState();
  await first.close();

  const second = await browser.newContext({ storageState: storage });
  const again = await second.newPage();
  await again.goto("/tasks");
  await expect(again.getByText("Across devices")).toBeVisible();
  await second.close();
});

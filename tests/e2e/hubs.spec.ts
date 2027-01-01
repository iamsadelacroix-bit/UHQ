import { expect, test } from "@playwright/test";

async function demo(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

test("every hub opens and the main create flow works", async ({ page }) => {
  await demo(page);

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill("Hub task");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Hub task")).toBeVisible();

  await page.goto("/planner/week");
  await expect(page.getByRole("heading", { name: "Planner", exact: true })).toBeVisible();
  await page.goto("/planner/quarter");
  await expect(page.getByRole("heading", { name: /Q/ })).toBeVisible();
  await page.goto("/planner/year");
  await expect(page.getByRole("heading", { name: /^20\d\d$/ })).toBeVisible();

  await page.goto("/money/debt");
  await expect(page.getByRole("heading", { name: "Debt tracker" })).toBeVisible();
  await expect(page.getByText("Payoff progress")).toBeVisible();

  await page.goto("/wellness");
  await page.getByRole("button", { name: "Mood 4" }).click();
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Water" })).toHaveValue("5");

  await page.goto("/wellness/history");
  await page.getByRole("button", { name: "30 days" }).click();
  await expect(page.getByRole("heading", { name: "History & charts" })).toBeVisible();

  await page.goto("/insights");
  await expect(page.getByRole("heading", { name: "Side by side" })).toBeVisible();
  await page.getByRole("button", { name: "60 days" }).click();

  await page.goto("/briefings");
  await page.getByRole("button", { name: "Morning", exact: true }).click();
  await expect(page.getByText(/Good morning, Alex\. Here is /)).toBeVisible();

  await page.goto("/career");
  await page.getByRole("button", { name: "Add application" }).click();
  await page.getByLabel("Organization").fill("Corner Shop");
  await page.getByRole("textbox", { name: "Role" }).fill("Clerk");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Corner Shop")).toBeVisible();

  await page.goto("/documents");
  await expect(page.getByText("lease-summary.txt")).toBeVisible();

  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  await page.goto("/appointments");
  await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Home & Life" })).toBeVisible();
  await page.goto("/beauty");
  await expect(page.getByRole("heading", { name: "Beauty", exact: true })).toBeVisible();
  await page.goto("/vision");
  await expect(page.getByRole("heading", { name: "Vision Board" })).toBeVisible();
  await page.goto("/misc");
  await page.getByRole("textbox", { name: "Brain dump" }).fill("Remember the library card");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Remember the library card")).toBeVisible();
  await page.goto("/coach");
  await expect(page.getByRole("heading", { name: "Life Coach" })).toBeVisible();
  await page.goto("/design");
  await expect(page.getByRole("heading", { name: "Design Studio" })).toBeVisible();
  await page.getByRole("button", { name: "Sage studio" }).click();
  await page.goto("/home");
  await page.getByRole("button", { name: "Edit layout" }).click();
  await page.getByRole("button", { name: "Add checklist" }).click();
  await expect(page.getByText("New checklist")).toBeVisible();
});

test("today does not repeat the same priority tasks in a second list", async ({ page }) => {
  await demo(page);
  await expect(page.getByRole("heading", { name: "Top 3 priorities" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Due today" })).toHaveCount(0);
  await expect(page.getByText(/What’s next|Happening now/).first()).toBeVisible();
});

test("today can log water, add a habit, update a shortcut, and pin a tab", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demo(page);
  await page.getByRole("button", { name: "Tap to add a glass" }).click();
  await expect(page.locator(".log-btn.water .log-val")).toHaveText("6/8");

  await page.getByLabel("Quick add a task").fill("Pack the lunch bag");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Pack the lunch bag")).toBeVisible();
  await page.getByLabel("Check off Pack the lunch bag").click();
  await expect(page.getByLabel("Check off Pack the lunch bag")).toHaveCount(0);

  await page.getByRole("button", { name: "Log Showers this week" }).click();
  await expect(page.getByText("3 of 5 showers")).toBeVisible();

  await page.getByRole("button", { name: "Add a habit" }).click();
  await page.getByLabel("Name").fill("Pages read");
  await page.getByRole("button", { name: "Save habit" }).click();
  await expect(page.getByRole("button", { name: "Log Pages read" })).toBeVisible();

  await page.goto("/more");
  await page.getByRole("button", { name: "Update" }).first().click();
  await page.getByLabel("Latest balance or note").fill("Checking last seen $300");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Checking last seen $300")).toBeVisible();

  await page.getByRole("button", { name: "Beauty", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Beauty" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Today" })).toBeVisible();
});

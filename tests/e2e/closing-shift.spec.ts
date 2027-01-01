import { expect, test, type Page } from "@playwright/test";

test.skip(Boolean(process.env.LIFEHQ_PROD), "runs in the demo");
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: "UTC" });

const DAY = "2027-03-03";

/** Starts the demo at a chosen moment with one linked shift and one thing to study. */
async function dayAt(page: Page, time: string) {
  await page.clock.setFixedTime(new Date(`${DAY}T${time}:00Z`));
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good/ }).first()).toBeVisible();
  await page.evaluate((day) => {
    const key = "lifehq.demo.v6";
    const data = JSON.parse(localStorage.getItem(key)!);
    const stamp = new Date().toISOString();
    data.settings.prefs.timezone = "UTC";
    data.calendar_events = [{ id: "shift", title: "Starbees", date: day, start: "14:00", end: "22:00", source: "ical", external_id: "work-1", location: "", updated_at: stamp }];
    data.appointments = [];
    data.priorities = [];
    data.tasks = [{ id: "asvab", title: "Study for the ASVAB", notes: "", date: day, start: null, end: null, priority_rank: null, done: false, hub_tag: "personal", repeat_rule: "none", due_date: day, completed_at: null, updated_at: stamp }];
    localStorage.setItem(key, JSON.stringify(data));
  }, DAY);
}

test("one tap from Today opens the whole evening, and a tick there shows everywhere", async ({ page }) => {
  await dayAt(page, "18:30");
  await page.goto("/today");
  await page.getByRole("link", { name: "Read full briefing" }).click();
  await expect(page.getByText(/Good evening, Alex\./)).toBeVisible();
  await expect(page.getByText(/check-in/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "2 PM" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Still open today" }).getByText("Study for the ASVAB")).toBeVisible();
  await expect(page.getByRole("region", { name: "Daily room tidy" })).toBeVisible();

  await page.getByRole("button", { name: "Start Night routine" }).click();
  const night = page.getByRole("region", { name: "Night routine" });
  await night.getByRole("checkbox").first().click();
  await expect(night.getByText(/1 of 4 done/)).toBeVisible();

  const tick = page.getByRole("checkbox", { name: "Mark Starbees done" });
  await tick.click();
  await expect(tick).toHaveAttribute("aria-checked", "true");
  for (const path of ["/planner", "/planner/week"]) {
    await page.goto(path);
    await expect(page.getByRole("checkbox", { name: "Mark Starbees done" })).toHaveAttribute("aria-checked", "true");
  }
  await page.goto("/today");
  await page.getByRole("button", { name: "See your whole day" }).click();
  await expect(page.getByRole("dialog").getByRole("checkbox", { name: "Mark Starbees done" })).toHaveAttribute("aria-checked", "true");
});

test("tomorrow opens once everything today is checked off", async ({ page }) => {
  await dayAt(page, "22:30");
  await page.goto("/planner");
  await page.getByRole("link", { name: "Next day" }).click();
  const closing = page.getByRole("region", { name: "Close out today" });
  await expect(closing.getByText(/2 of 2 still open/)).toBeVisible();
  await closing.getByRole("button", { name: "Starbees didn’t happen" }).click();
  await closing.getByRole("button", { name: "Put Starbees back" }).click();
  await closing.getByRole("checkbox", { name: "Mark Starbees done" }).click();
  await closing.getByRole("button", { name: "Move Study for the ASVAB to tomorrow" }).click();
  await expect(closing).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open Study for the ASVAB" })).toBeVisible();
});

test("a day left open waits for you in the morning, and planning ahead stays open", async ({ page }) => {
  await dayAt(page, "12:00");
  await page.clock.setFixedTime(new Date("2027-03-04T08:00:00Z"));
  await page.goto("/planner");
  const closing = page.getByRole("region", { name: "Close out yesterday" });
  await expect(closing).toBeVisible();
  await page.goto("/planner?date=2036-06-12");
  await expect(closing).toHaveCount(0);
  await page.goto("/planner");
  await closing.getByRole("checkbox", { name: "Mark Starbees done" }).click();
  await closing.getByRole("checkbox", { name: "Mark Study for the ASVAB done" }).click();
  await expect(closing).toHaveCount(0);
});

test("the morning briefing starts with the routine and skips what is not due", async ({ page }) => {
  await dayAt(page, "08:00");
  await page.goto("/briefings");
  await expect(page.getByText("Good morning, Alex. Here is Mar 3.")).toBeVisible();
  await page.getByRole("button", { name: "Start Morning routine" }).click();
  const titles = page.locator(".routine-title");
  await expect(titles.nth(0)).toHaveText("Morning routine");
  await expect(titles.nth(1)).toHaveText("Schedule");
  await page.getByRole("checkbox", { name: "Mark Study for the ASVAB done" }).click();
  await page.goto("/planner");
  await page.getByRole("button", { name: "Open Study for the ASVAB" }).click();
  await page.getByRole("button", { name: "Delete task" }).click();
  await page.getByRole("button", { name: /^Yes/ }).click();
  await page.goto("/briefings");
  await expect(page.getByRole("region", { name: "Schedule" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Due today" })).toHaveCount(0);
});

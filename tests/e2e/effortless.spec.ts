import { expect, test, type Page } from "@playwright/test";

test.skip(Boolean(process.env.LIFEHQ_PROD), "runs in the demo");
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function demo(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

/** Like the first day: no payday, accounts, bills, calendar or habits. */
async function dayOne(page: Page) {
  await page.evaluate(() => {
    const key = "lifehq.demo.v6";
    const data = JSON.parse(localStorage.getItem(key)!);
    Object.assign(data, { accounts: [], bills: [], transactions: [], debts: [], calendar_events: [], vision_items: [] });
    Object.assign(data.settings, { payday_cadence: null, payday_anchor: null, payday_weekday: null, buffer: 0, planned_savings: 0 });
    data.connections = data.connections.map((row: object) => ({ ...row, status: "disconnected" }));
    data.settings.prefs.habits = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.goto("/today");
}

test("three answers give three statements to keep or tweak, and one can sit on Today", async ({ page }) => {
  await demo(page);
  await page.goto("/vision");
  await page.getByRole("button", { name: "+ Add statement" }).click();
  const sheet = page.getByRole("dialog", { name: "New statement" });
  await sheet.getByLabel("What does your ideal Tuesday morning look like?").fill("Slow coffee and a walk");
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByLabel(/Pick 3 words/).fill("calm, strong, free");
  await sheet.getByRole("button", { name: "Next" }).click();
  await sheet.getByRole("button", { name: "Write my statements" }).click();
  await expect(sheet.getByRole("group")).toHaveCount(3);
  await sheet.getByRole("group", { name: "Statement 1" }).getByRole("button", { name: "Keep this one" }).click();
  await expect(sheet.getByText("On your board ✓")).toBeVisible();
  await sheet.getByRole("group", { name: "Statement 2" }).getByRole("button", { name: "Tweak it" }).click();
  await sheet.getByLabel("Change the words").fill("Calm and strong, every day.");
  await sheet.getByRole("group", { name: "Statement 2" }).getByRole("button", { name: "Keep this one" }).click();
  await sheet.getByRole("button", { name: "Done", exact: true }).click();
  const mine = page.getByRole("button", { name: "Edit Calm and strong, every day." });
  await expect(mine).toBeVisible();
  await expect(page.getByRole("button", { name: /^Edit My \d+ mornings feel like this: slow coffee/ })).toBeVisible();
  await mine.locator("..").getByRole("button", { name: "Show this statement on Today" }).click();
  await page.goto("/today");
  await page.getByRole("link", { name: "Open Vision Board: Calm and strong, every day." }).click();
  await expect(page).toHaveURL(/\/vision/);
  await page.getByRole("button", { name: "Take this statement off Today" }).click();
  await page.goto("/today");
  await expect(page.getByRole("link", { name: /Open Vision Board/ })).toHaveCount(0);
});

test("a picture is one tap away and leaves Today when it is removed", async ({ page }) => {
  await demo(page);
  await dayOne(page);
  await page.goto("/vision");
  await page.getByRole("button", { name: "+ Add now" }).first().click();
  await page.getByRole("dialog", { name: "Add a picture" }).getByRole("button", { name: "Add picture: A trip away" }).click();
  await expect(page.getByRole("img", { name: "A trip away" })).toBeVisible();
  await page.getByRole("button", { name: "Show A trip away on Today" }).click();
  await page.goto("/today");
  await expect(page.getByRole("link", { name: "Open Vision Board: A trip away" })).toBeVisible();
  await page.goto("/vision");
  await page.getByRole("button", { name: "Remove picture" }).click();
  await page.getByRole("button", { name: "Yes, remove" }).click();
  await page.goto("/today");
  await expect(page.getByRole("heading", { name: /Good/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Open Vision Board/ })).toHaveCount(0);
});

test("day one: payday, balance and bills turn into a daily amount on the spot", async ({ page }) => {
  await demo(page);
  await dayOne(page);
  await page.getByRole("button", { name: "Work it out" }).click();
  const sheet = page.getByRole("dialog", { name: "What can I spend each day?" });
  await sheet.getByRole("button", { name: "Save my plan" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Pick your next payday.");
  const at = (days: number) => page.evaluate((add) => { const day = new Date(); day.setDate(day.getDate() + add); return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`; }, days);
  const payday = await at(10);
  await sheet.getByLabel("Next payday").fill(payday);
  await sheet.getByLabel("In checking right now").fill("1000");
  await expect(sheet.getByRole("status")).toContainText("You can spend each day$100.00");
  await sheet.getByLabel("Bill 1 name").fill("Rent");
  await sheet.getByLabel("Bill 1 amount").fill("400");
  await sheet.getByLabel("Bill 1 day of the month").fill(String(Number((await at(3)).slice(8))));
  await expect(sheet.getByRole("status")).toContainText("$60.00");
  await sheet.getByRole("button", { name: "Save my plan" }).click();
  await expect(page.getByText("$60.00 safe to spend")).toBeVisible();
  await expect(page.getByRole("button", { name: "Work it out" })).toHaveCount(0);
  await page.goto("/money/bills");
  await expect(page.getByText("Rent").first()).toBeVisible();
});

test("the setup card can be put away", async ({ page }) => {
  await demo(page);
  await dayOne(page);
  await page.getByRole("button", { name: "Not now" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: /Good/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Work it out" })).toHaveCount(0);
});

test("the briefing card asks for a calendar until there is one", async ({ page }) => {
  await demo(page);
  await expect(page.getByRole("button", { name: "Connect my calendar" })).toHaveCount(0);
  await dayOne(page);
  await page.route("**/api/calendar/ical", (route) => {
    expect(route.request().postDataJSON().url).toBe("https://calendar.example/me.ics");
    return route.fulfill({ json: { events: [{ uid: "e1", title: "Book club", date: "2027-01-04", start: "18:00", end: "19:00", location: "" }] } });
  });
  await page.getByRole("button", { name: "Connect my calendar" }).click();
  const sheet = page.getByRole("dialog", { name: "Connect your calendar" });
  await sheet.getByRole("button", { name: "iPhone or iCloud" }).click();
  await sheet.getByLabel("Calendar link").fill("webcal://calendar.example/me.ics");
  await sheet.getByRole("button", { name: "Connect calendar" }).click();
  await expect(sheet.getByText(/Connected ✓/)).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Connect my calendar" })).toHaveCount(0);
});

test("a starter pack fills in habits and a morning routine", async ({ page }) => {
  await demo(page);
  await dayOne(page);
  await page.getByRole("button", { name: /^Wellness Reset/ }).click();
  await expect(page.getByRole("button", { name: "Log Move for 20 minutes" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Starter packs" })).toHaveCount(0);
  await page.goto("/home");
  await expect(page.getByText("Morning routine").first()).toBeVisible();
});

test("first-time setup can start with a pack", async ({ page }) => {
  await demo(page);
  await page.evaluate(() => {
    const key = "lifehq.demo.v6";
    const data = JSON.parse(localStorage.getItem(key)!);
    Object.assign(data.settings, { setup_step: 0, setup_completed: false });
    data.settings.prefs.habits = [];
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.goto("/setup");
  for (let step = 0; step < 3; step += 1) await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /^Budget Focus/ }).click();
  await expect(page.getByRole("button", { name: /^Budget Focus/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Finish" }).click();
  await page.waitForURL(/\/today/);
  const habits = await page.evaluate(() => JSON.parse(localStorage.getItem("lifehq.demo.v6")!).settings.prefs.habits.length);
  expect(habits).toBe(3);
});

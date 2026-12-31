import { expect, test, type Page } from "@playwright/test";

test.skip(Boolean(process.env.LIFEHQ_PROD), "runs in the demo");
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function demo(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

test("any year can be opened and planned, ten years out included", async ({ page }) => {
  await demo(page);
  const far = new Date().getFullYear() + 10;
  await page.goto("/planner/year");
  await page.getByRole("button", { name: String(far), exact: true }).click();
  await expect(page.getByRole("heading", { name: String(far), exact: true })).toBeVisible();
  await page.getByRole("link", { name: /^Jun/ }).click();
  await expect(page.getByText(`June ${far}`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Jun 12", exact: true }).click();
  const day = page.getByRole("dialog", { name: `Jun 12, ${far}` });
  await day.getByRole("button", { name: "Add task" }).click();
  await page.getByLabel("Title").fill("Pay off the house");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Pay off the house")).toBeVisible();
  await page.goto("/planner");
  await page.getByLabel("Year").selectOption(String(far));
  await page.getByLabel("Month").selectOption("6");
  await expect(page).toHaveURL(new RegExp(`date=${far}-06`));
  await page.goto(`/planner?date=${far}-06-12`);
  await expect(page.getByRole("button", { name: "Open Pay off the house" })).toBeVisible();
});

test("month, week and quarter jump between years too", async ({ page }) => {
  await demo(page);
  const next = String(new Date().getFullYear() + 2);
  await page.goto("/planner/month");
  await page.getByLabel("Year").selectOption(next);
  await page.getByLabel("Month").selectOption("2");
  await expect(page.getByText(`February ${next}`, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: `Feb 1, ${next}` })).toBeVisible();
  await page.goto("/planner/week");
  await page.getByLabel("Year").selectOption(next);
  await expect(page.locator(".screen-kicker")).toContainText(next);
  await page.goto("/planner/quarter");
  await page.getByRole("button", { name: next, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(new RegExp(`^Q\\d ${next}$`));
});

test("shifts added after linking show up when the app is opened again, and one bad calendar does not stop the rest", async ({ page }) => {
  await demo(page);
  const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString("en-CA");
  const make = (uid: string, title: string) => ({ uid, title, date: tomorrow, start: "14:00", end: "22:00", location: "" });
  let shifts: ReturnType<typeof make>[] = [];
  let homeDown = false;
  await page.route("**/api/calendar/ical", (route) => {
    const home = route.request().postDataJSON().url.includes("home");
    if (home && homeDown) return route.fulfill({ status: 502, json: { error: "down" } });
    return route.fulfill({ json: home ? { name: "Home", events: [make("h", "Dinner")] } : { name: "Work", events: shifts } });
  });
  await page.goto("/planner");
  await page.getByRole("button", { name: "Connect calendar" }).click();
  for (const name of ["home", "work"]) {
    await page.getByRole("button", { name: "iPhone or iCloud" }).click();
    await page.getByLabel("Calendar link").fill(`webcal://calendar.example/${name}.ics`);
    await page.getByRole("dialog").getByRole("button", { name: "Connect calendar" }).click();
    await expect(page.getByRole("button", { name: `Remove ${name[0].toUpperCase()}${name.slice(1)}` })).toBeVisible();
  }
  await expect(page.getByText("Nothing coming up on this calendar")).toBeVisible();
  await expect(page.getByText(/1 coming up · next: Dinner, .* at 2:00 PM/)).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();

  shifts = [make("s", "Work shift")];
  homeDown = true;
  await page.getByRole("link", { name: "Next day" }).click();
  await page.getByRole("button", { name: "Update now" }).click();
  await expect(page.getByRole("button", { name: "Open Work shift" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open Dinner" })).toBeVisible();
  await expect(page.getByText(/“Home” could not be read just now/)).toBeVisible();

  shifts = [make("s", "Work shift"), make("s2", "Late shift")];
  await page.evaluate(() => {
    const key = "lifehq.demo.v6";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.connections.find((row: { provider: string }) => row.provider === "ical").last_sync = new Date(Date.now() - 2 * 60000).toISOString();
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "Open Late shift" })).toBeVisible();
});

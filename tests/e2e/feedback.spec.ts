import { expect, test, type Page } from "@playwright/test";

test.skip(Boolean(process.env.LIFEHQ_PROD), "runs in the demo");
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function demo(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

test("suggested stickers can all be taken off again, one by one or together", async ({ page }) => {
  await demo(page);
  await page.goto("/money");
  const art = page.locator("[data-sticker-page=money] > div");
  await page.getByRole("button", { name: "Edit layout" }).click();
  const panel = page.getByRole("region", { name: "Editing Money" });
  await panel.getByRole("button", { name: "Suggested placements" }).click();
  await expect(art).toHaveCount(4);
  await panel.getByRole("button", { name: "Take off flower sticker" }).click();
  await expect(art).toHaveCount(3);
  await panel.getByRole("button", { name: "Remove all" }).click();
  await expect(art).toHaveCount(0);
  await panel.getByRole("button", { name: "Done" }).click();
  await expect(panel).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Money", exact: true })).toBeVisible();
  await expect(art).toHaveCount(0);
});

test("there is always a way out of editing", async ({ page }) => {
  await demo(page);
  for (const path of ["/design", "/money", "/planner", "/today", "/beauty"]) {
    await page.goto(path);
    for (const leave of ["Done", "Stop editing"]) {
      await page.getByRole("button", { name: "Edit layout" }).click();
      const panel = page.getByRole("region", { name: /^Editing / });
      const box = (await panel.boundingBox())!;
      expect(box.y).toBeGreaterThan(200);
      expect(box.y + box.height).toBeLessThan(844);
      await panel.getByRole("button", { name: "Fold tools away" }).click();
      await panel.getByRole("button", { name: "Show tools" }).click();
      await page.getByRole("button", { name: leave, exact: true }).click();
      await expect(panel).toHaveCount(0);
    }
  }
});

test("payday and what to keep back are changed on the Money page", async ({ page }) => {
  await demo(page);
  await page.goto("/money");
  const plan = page.getByRole("region", { name: "Payday plan" });
  await plan.getByRole("button", { name: "Change" }).click();
  const sheet = page.getByRole("dialog", { name: "Your payday" });
  await sheet.getByLabel("How often are you paid?").selectOption("semimonthly");
  await sheet.getByLabel("First payday").selectOption("5");
  await sheet.getByLabel("Second payday").selectOption("5");
  await sheet.getByLabel(/Always keep/).fill("");
  await sheet.getByLabel(/Save before/).fill("");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Pick two different days.");
  await sheet.getByLabel("Second payday").selectOption("20");
  await expect(sheet.getByRole("status")).toContainText("until");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(plan).toContainText("Twice a month");
  await expect(plan).toContainText(/Next payday\w+ (5|20)/);
  await expect(plan).toContainText("Always keep in checkingNothing");
  await expect(page.locator(".money-hero")).not.toContainText(/kept back|savings/);
});

test("an iPhone calendar is connected from the Planner, updates, and can be removed", async ({ page }) => {
  await demo(page);
  let title = "Brunch with Mom";
  await page.route("**/api/calendar/ical", (route) => {
    const body = route.request().postDataJSON();
    expect(body.url).toBe("https://p1-caldav.icloud.com/published/2/abc");
    expect(body.zone).toBeTruthy();
    const day = new Date();
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    return route.fulfill({ json: { name: "Family", events: [{ uid: "b", title, date, start: "11:00", end: "12:00", location: "Cafe" }] } });
  });
  await page.goto("/planner");
  await page.getByRole("button", { name: "Connect calendar" }).click();
  const sheet = page.getByRole("dialog", { name: "Connect your calendar" });
  await sheet.getByRole("button", { name: "iPhone or iCloud" }).click();
  await expect(sheet.getByText("Open the Calendar app on your iPhone.")).toBeVisible();
  await sheet.getByLabel("Calendar link").fill("hello");
  await sheet.getByRole("button", { name: "Connect calendar" }).click();
  await expect(sheet.getByRole("status")).toContainText("Paste the whole calendar link");
  await sheet.getByLabel("Calendar link").fill("webcal://p1-caldav.icloud.com/published/2/abc");
  await sheet.getByRole("button", { name: "Connect calendar" }).click();
  const done = page.getByRole("dialog", { name: "Your calendars" });
  await expect(done.getByRole("status")).toContainText("Connected ✓");
  title = "Brunch moved to Dad’s";
  await done.getByRole("button", { name: "Update now" }).click();
  await expect(done.getByText("Up to date ✓")).toBeVisible();
  await done.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: /^Family · Updated just now/ })).toBeVisible();
  await expect(page.getByText("Brunch with Mom")).toHaveCount(0);
  await page.getByRole("button", { name: "Open Brunch moved to Dad’s" }).click();
  await expect(page.getByText("This comes from your linked calendar.")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: /^Family/ }).click();
  await done.getByRole("button", { name: "Remove Family" }).click();
  await done.getByRole("button", { name: "Yes, remove" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("Brunch moved to Dad’s")).toHaveCount(0);
});

test("a linked calendar catches up by itself when the app is opened", async ({ page }) => {
  await demo(page);
  let asked = 0;
  await page.route("**/api/calendar/ical", (route) => {
    asked += 1;
    return route.fulfill({ json: { name: "Work", events: [{ uid: "n", title: "New since yesterday", date: new Date().toLocaleDateString("en-CA"), start: "10:00", end: "10:30", location: "" }] } });
  });
  await page.evaluate(() => {
    const key = "lifehq.demo.v6";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.settings.prefs.calendars = [{ url: "https://calendar.example/w.ics", name: "Work" }];
    data.connections = data.connections.filter((row: { provider: string }) => row.provider !== "ical");
    data.connections.push({ id: "ical", provider: "ical", status: "connected", last_sync: new Date(Date.now() - 2 * 3600000).toISOString(), detail: "", updated_at: "" });
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.goto("/planner");
  await expect(page.getByRole("button", { name: "Open New since yesterday" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Work · Updated just now/ })).toBeVisible();
  expect(asked).toBe(1);
});

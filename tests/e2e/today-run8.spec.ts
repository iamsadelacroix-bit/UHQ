import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";

async function demo(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

test.beforeAll(() => {
  mkdirSync(ARTIFACTS, { recursive: true });
});

for (const viewport of [
  { name: "iPhone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  test(`${viewport.name} Today meal sheet, water undo, and deep links`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await demo(page);

    await page.getByRole("button", { name: "Log a meal" }).click();
    await expect(page.getByRole("dialog", { name: "Log a meal" })).toBeVisible();
    await expect(page.getByLabel("What you ate")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACTS}/today_meal_sheet_${viewport.name.toLowerCase()}_final.png` });
    await page.getByLabel("What you ate").fill("Chick-fil-A meal");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator(".today-log-row").filter({ hasText: "Chick-fil-A meal" })).toBeVisible();
    await page.locator(".today-log-row").filter({ hasText: "Chick-fil-A meal" }).getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("What you ate").fill("McDonald's meal");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator(".today-log-row").filter({ hasText: "McDonald's meal" })).toBeVisible();

    const before = await page.locator(".log-btn.water .log-val").innerText();
    await page.getByRole("button", { name: "Tap to add a glass" }).click();
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACTS}/today_water_undo_${viewport.name.toLowerCase()}_final.png` });
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".log-btn.water .log-val")).toHaveText(before);
    await page.getByRole("button", { name: "Remove a glass" }).click();
    await expect(page.locator(".log-btn.water .log-val")).not.toHaveText(before);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".log-btn.water .log-val")).toHaveText(before);

    const next = page.locator("a.next-hero, a.mn-hero, a.sc-hero, a.desk-hero").first();
    const nextName = (await next.getAttribute("aria-label")) ?? "";
    await next.click();
    if (nextName.includes("appointment") || page.url().includes("/appointments")) {
      await expect(page).toHaveURL(/\/appointments/);
    } else {
      await expect(page).toHaveURL(/\/planner/);
    }
    await page.screenshot({ path: `${ARTIFACTS}/today_whats_next_${viewport.name.toLowerCase()}_final.png` });

    if (viewport.width < 900) {
      await page.goto("/today");
      await page.getByRole("link", { name: "Open safe to spend" }).click();
      await expect(page).toHaveURL(/\/money\/budget/);
    }

    await page.goto("/today");
    await page.getByRole("link", { name: "Read full briefing" }).click();
    await expect(page).toHaveURL(/\/briefings/);
    await expect(page.getByRole("heading", { name: "Briefings" })).toBeVisible();

    await page.goto("/today");
    await page.getByLabel("Check off Evening walk").click();
    await expect(page).toHaveURL(/\/today/);
    await expect(page.getByLabel("Check off Evening walk")).toHaveAttribute("aria-checked", "true");
    await page.getByRole("link", { name: "Open priorities" }).click();
    await expect(page).toHaveURL(/\/planner/);

    if (viewport.width >= 900) {
      await page.goto("/today");
      await page.getByRole("link", { name: "Open tomorrow in Planner" }).click();
      await expect(page).toHaveURL(/\/planner\?date=/);
      await expect(page.getByRole("heading", { name: "Planner" })).toBeVisible();
      await page.screenshot({ path: `${ARTIFACTS}/today_tomorrow_planner_desktop_final.png` });

      await page.goto("/today");
      await page.getByRole("link", { name: "Open Beauty schedule" }).click();
      await expect(page).toHaveURL(/\/beauty/);
      await expect(page.getByRole("heading", { name: "Beauty" })).toBeVisible();

      await page.goto("/today");
      await page.getByRole("link", { name: "Open Appointments" }).click();
      await expect(page).toHaveURL(/\/appointments$/);
      await page.goto("/today");
      const appointment = page.locator(".desk-panel").filter({ hasText: "Appointments" }).getByRole("link").nth(1);
      await appointment.click();
      await expect(page).toHaveURL(/\/appointments\?item=/);
      await expect(page.locator(".appt-row.is-target")).toBeVisible();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.screenshot({ path: `${ARTIFACTS}/today_appointment_deeplink_desktop_final.png` });

      await page.goto("/today");
      await page.getByRole("link", { name: "Open Vision" }).click();
      await expect(page).toHaveURL(/\/vision/);
      await expect(page.getByRole("heading", { name: "Vision Board" })).toBeVisible();
      await page.screenshot({ path: `${ARTIFACTS}/today_vision_deeplink_desktop_final.png` });

      await page.goto("/today");
      await page.getByRole("link", { name: "Open safe to spend" }).click();
      await expect(page).toHaveURL(/\/money\/budget/);
      await expect(page.getByRole("heading", { name: "Weekly budget" })).toBeVisible();
    }
  });
}

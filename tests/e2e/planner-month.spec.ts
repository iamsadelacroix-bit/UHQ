import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function demo(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

test("iPhone month view opens the last December row and the hint add buttons", async ({ page }) => {
  await demo(page);
  await page.goto("/planner/month");
  await expect(page.getByRole("heading", { name: "Month" })).toBeVisible();
  for (let step = 0; step < 14 && !(await page.getByText("2026-12").isVisible().catch(() => false)); step += 1) {
    const label = await page.locator("text=/^\\d{4}-\\d{2}$/").first().textContent();
    await page.getByRole("button", { name: label && label > "2026-12" ? "Previous" : "Next" }).click();
  }
  await expect(page.getByText("2026-12")).toBeVisible();

  const lastRow = page.locator(".month-grid .month-day").last();
  await expect(lastRow).toHaveAttribute("aria-label", "Dec 31");
  await lastRow.scrollIntoViewIfNeeded();
  const box = await lastRow.boundingBox();
  expect(box).toBeTruthy();
  const hit = await page.evaluate(({ x, y }) => {
    const node = document.elementFromPoint(x, y);
    return node?.closest("button")?.getAttribute("aria-label") ?? node?.textContent ?? null;
  }, { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 });
  expect(hit).toBe("Dec 31");
  await lastRow.click();
  const daySheet = page.getByRole("dialog", { name: "Dec 31" });
  await expect(daySheet).toBeVisible();
  await daySheet.getByRole("button", { name: "Close" }).click();
  await expect(daySheet).toHaveCount(0);

  const hint = page.locator(".month-hint");
  await hint.scrollIntoViewIfNeeded();
  await hint.getByRole("button", { name: "Planner" }).click();
  const plannerSheet = page.getByRole("dialog", { name: "Add task" });
  await expect(plannerSheet).toBeVisible();
  await expect(plannerSheet.getByLabel("Date")).toHaveValue("2026-12-31");
  await plannerSheet.getByRole("button", { name: "Close" }).click();

  await hint.getByRole("button", { name: "Quick Add" }).click();
  await expect(page.getByRole("dialog", { name: "Quick add" })).toBeVisible();
  await page.screenshot({ path: "/opt/cursor/artifacts/iphone-planner-month-dec31.png" });
});

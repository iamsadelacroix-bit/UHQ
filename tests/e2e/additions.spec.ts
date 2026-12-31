import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("demo settings can download and restore a backup", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await page.waitForURL(/\/today/);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON backup" }).click();
  const jsonFile = await jsonDownload;
  const jsonPath = await jsonFile.path();
  expect(jsonPath).toBeTruthy();
  const backup = JSON.parse(readFileSync(jsonPath!, "utf8"));
  expect(backup.app).toBe("life-hq");
  expect(backup.data.settings.display_name).toBe("Alex");

  const moneyDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download money CSV" }).click();
  const moneyFile = await moneyDownload;
  expect(await moneyFile.path()).toBeTruthy();
  expect(readFileSync((await moneyFile.path())!, "utf8")).toContain("record_type");

  const trackerDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download trackers CSV" }).click();
  expect(readFileSync((await (await trackerDownload).path())!, "utf8")).toContain("checkin");

  await page.getByLabel("Display name").fill("Backup Test");
  await expect(page.getByLabel("Display name")).toHaveValue("Backup Test");
  await page.getByLabel("Restore from JSON backup").setInputFiles(jsonPath!);
  await expect(page.getByText("Backup restored on this device.")).toBeVisible();
  await expect(page.getByLabel("Display name")).toHaveValue("Alex");

  await page.getByLabel("Restore from JSON backup").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{not json"),
  });
  await expect(page.getByText("That file is not a Life HQ backup.")).toBeVisible();
});

test("demo forgot password explains that demo has no password", async ({ page }) => {
  await page.goto("/forgot");
  await expect(page.getByRole("heading", { name: "Forgot password" })).toBeVisible();
  await expect(page.getByText("Demo mode has no password.")).toBeVisible();
});

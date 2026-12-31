import { expect, test } from "@playwright/test";

test("manifest is installable and Settings offers Install Life HQ", async ({ page, request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBeTruthy();
  const data = await manifest.json();
  expect(data.name).toBe("Life HQ");
  expect(data.short_name).toBe("Life HQ");
  expect(data.id).toBe("/");
  expect(data.start_url).toBe("/today");
  expect(data.scope).toBe("/");
  expect(data.display).toBe("standalone");
  expect(data.icons.some((icon: { sizes: string }) => icon.sizes === "192x192")).toBeTruthy();
  expect(data.icons.some((icon: { sizes: string; purpose?: string }) => icon.sizes === "512x512" && icon.purpose === "maskable")).toBeTruthy();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Install Life HQ" })).toBeVisible();
  await page.getByRole("button", { name: "Install Life HQ" }).click();
  await expect(page.getByRole("dialog", { name: "Install Life HQ" })).toBeVisible();
  await page.screenshot({ path: "/opt/cursor/artifacts/install_life_hq_settings_desktop_final.png" });
});

test("desktop install hint shows once and can be dismissed", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
  await page.evaluate(() => {
    const raw = localStorage.getItem("lifehq.demo.v6");
    if (!raw) return;
    const data = JSON.parse(raw);
    data.settings.install_hint_dismissed = false;
    localStorage.setItem("lifehq.demo.v6", JSON.stringify(data));
  });
  await page.reload();
  await expect(page.getByText("Install Life HQ on this computer.")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Install Life HQ on this computer.")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
  await expect(page.getByText("Install Life HQ on this computer.")).toHaveCount(0);
});

test("standalone detection hides the install button", async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      if (query.includes("display-mode: standalone")) {
        return { matches: true, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false } as MediaQueryList;
      }
      return original(query);
    };
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Install Life HQ" })).toHaveCount(0);
});

import { expect, test } from "@playwright/test";

test("security headers are present and analytics stays off without PostHog", async ({ page }) => {
  const response = await page.goto("/sign-in");
  expect(response).toBeTruthy();
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["strict-transport-security"]).toContain("max-age=63072000");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["x-content-type-options"]).toBe("nosniff");

  const posthogCalls: string[] = [];
  page.on("request", (request) => {
    if (/https?:\/\/[^/]*posthog\.com/i.test(request.url())) posthogCalls.push(request.url());
  });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await page.waitForURL(/\/today/);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByText("Analytics stays off until PostHog is configured.")).toBeVisible();
  await expect(page.getByLabel("Share anonymous usage and error reports")).not.toBeChecked();
  expect(posthogCalls).toEqual([]);
});

import { chromium } from "@playwright/test";
import fs from "node:fs";

const base = process.env.LIFEHQ_URL ?? "http://127.0.0.1:3000";
const routes = [
  "/today", "/planner", "/planner/week", "/planner/month", "/planner/quarter", "/planner/year",
  "/tasks", "/briefings", "/inbox", "/money", "/money/budget", "/money/bills", "/money/savings",
  "/money/debt", "/money/transactions", "/money/alerts", "/wellness", "/wellness/meals",
  "/wellness/history", "/insights", "/career", "/documents", "/settings", "/more",
];
const viewports = [
  { name: "iphone", width: 390, height: 844 },
  { name: "ipad", width: 820, height: 1180 },
  { name: "desktop", width: 1280, height: 800 },
];
const problems = [];
const browser = await chromium.launch({ channel: "chrome" });

for (const theme of ["light", "dark"]) {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.on("pageerror", (error) => problems.push(`${theme} ${viewport.name} ${error.message}`));
    await page.goto(`${base}/sign-in`);
    await page.getByRole("button", { name: "Continue in demo" }).click();
    await page.waitForURL("**/today");
    if (theme === "dark") {
      await page.goto(`${base}/settings`);
      await page.getByRole("button", { name: /Switch to dark/ }).click();
    }
    for (const route of routes) {
      const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
      if (!response || response.status() >= 400) problems.push(`${theme} ${viewport.name} ${route} status ${response?.status()}`);
      if (!(await page.locator("h1").count())) problems.push(`${theme} ${viewport.name} ${route} missing h1`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      if (overflow) problems.push(`${theme} ${viewport.name} ${route} horizontal overflow`);
      const themeAttr = await page.locator("html").getAttribute("data-theme");
      if (themeAttr !== theme) problems.push(`${theme} ${viewport.name} ${route} theme ${themeAttr}`);
    }
    if (viewport.name === "iphone" && theme === "light") {
      await page.goto(`${base}/today`, { waitUntil: "networkidle" });
      await page.locator("nav[aria-label='Primary']").waitFor();
      const rows = await page.locator("nav[aria-label='Primary']").count();
      if (!rows) problems.push("iphone missing tab bar");
      const bannerEverywhere = await page.goto(`${base}/money`).then(() => page.getByText("Add Life HQ to your Home Screen").count());
      if (bannerEverywhere) problems.push("install banner still on Money");
    }
    if (viewport.name === "desktop") {
      await page.goto(`${base}/today`);
      if (await page.getByText("Add Life HQ to your Home Screen").count()) problems.push(`${theme} desktop install banner`);
    }
    await context.close();
  }
}

await browser.close();
if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log("viewport QA passed");
fs.writeFileSync("/tmp/lifehq-viewport-qa.txt", "passed\n");

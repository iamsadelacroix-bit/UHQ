import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const base = process.env.LIFEHQ_URL ?? "http://127.0.0.1:3000";
const out = "/tmp/lifehq-qa";
fs.mkdirSync(out, { recursive: true });

const routes = [
  "/today", "/planner", "/planner/week", "/planner/month", "/planner/quarter", "/planner/year",
  "/tasks", "/briefings", "/inbox", "/money", "/money/budget", "/money/bills", "/money/savings",
  "/money/debt", "/money/transactions", "/money/alerts", "/wellness", "/wellness/meals",
  "/wellness/history", "/insights", "/career", "/documents", "/settings", "/more", "/setup",
  "/appointments", "/home", "/beauty", "/vision", "/misc", "/coach", "/design",
];

const viewports = [
  { name: "iphone", width: 390, height: 844 },
  { name: "ipad", width: 820, height: 1180 },
  { name: "desktop", width: 1280, height: 800 },
];

const browser = await chromium.launch({ channel: "chrome" });
const problems = [];

for (const viewport of viewports) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(`${viewport.name} pageerror ${error.message}`));
  await page.goto(`${base}/sign-in`);
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await page.waitForURL("**/today");
  for (const route of routes) {
    const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
    if (!response || response.status() >= 400) problems.push(`${viewport.name} ${route} status ${response?.status()}`);
    const heading = page.locator("h1").first();
    if (!(await heading.count())) problems.push(`${viewport.name} ${route} missing h1`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (overflow) problems.push(`${viewport.name} ${route} horizontal overflow`);
  }
  if (viewport.name === "iphone" || viewport.name === "desktop") {
    for (const route of ["/today", "/planner", "/money", "/wellness"]) {
      await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
      await page.screenshot({ path: path.join(out, `${viewport.name}${route.replaceAll("/", "-")}.png`), fullPage: true });
    }
  }
  await context.close();
}

// Error and empty states on iPhone
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(`${base}/wellness`);
await page.getByRole("textbox", { name: "Sleep hours" }).fill("30");
await page.getByRole("button", { name: "Save check-in" }).click();
if (!(await page.getByText("Sleep must be between 0 and 24 hours.").count())) problems.push("sleep validation missing");

await page.goto(`${base}/settings`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Clear demo data" }).click();
await page.goto(`${base}/today`, { waitUntil: "networkidle" });
await page.getByText("Today is open ✨ Add your first priority when you are ready.").waitFor();
await page.goto(`${base}/money`, { waitUntil: "networkidle" });
await page.getByText("Add your bank data").waitFor();
await page.goto(`${base}/tasks`, { waitUntil: "networkidle" });
await page.getByText("All clear").waitFor();

await page.goto(`${base}/settings`);
await page.getByRole("button", { name: "Reload sample data" }).click();
await page.goto(`${base}/inbox`);
await page.getByText("Statement ready").click();
await page.getByRole("button", { name: "Draft reply" }).click();
await page.getByLabel("Message").fill("Thanks, I will confirm by Friday.");
await page.getByRole("button", { name: "Send…" }).click();
if (!(await page.getByText("Confirm send").count())) problems.push("send confirmation missing");
await page.getByRole("button", { name: "Yes, send" }).click();
if (!(await page.getByText("Sent in demo mode").count())) problems.push("demo send missing");

await page.goto(`${base}/money/transactions`);
const bad = path.join(out, "bad.txt");
fs.writeFileSync(bad, "nope");
await page.locator('input[type="file"]').setInputFiles(bad);
if (!(await page.getByText("Use a CSV file.").count())) problems.push("csv type error missing");

await context.close();
await browser.close();

if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log("QA passed");
console.log(fs.readdirSync(out).join("\n"));

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "/tmp/lifehq-shots/pass1";
mkdirSync(out, { recursive: true });

const pages = [
  ["today", "/today"],
  ["week", "/planner/week"],
  ["appointments", "/appointments"],
  ["home", "/home"],
  ["wellness", "/wellness"],
  ["beauty", "/beauty"],
  ["vision", "/vision"],
  ["misc", "/misc"],
  ["coach", "/coach"],
  ["design", "/design"],
  ["money", "/money"],
  ["insights", "/insights"],
  ["more", "/more"],
];

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
await page.goto("http://127.0.0.1:3000/sign-in", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Continue in demo" }).click();
await page.waitForURL("**/today");
await page.waitForTimeout(600);

for (const [name, path] of pages) {
  await page.goto(`http://127.0.0.1:3000${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/iphone-${name}.png`, fullPage: false });
}

await page.setViewportSize({ width: 1280, height: 800 });
await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/desktop-today.png`, fullPage: false });

await browser.close();
console.log("wrote", out);

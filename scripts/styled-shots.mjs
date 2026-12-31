import { chromium } from "playwright";
import { copyFileSync } from "node:fs";

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();

async function fresh() {
  await page.goto("http://127.0.0.1:3000/sign-in", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.goto("http://127.0.0.1:3000/sign-in", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await page.getByRole("heading", { name: /Good (morning|afternoon|evening), Alex/ }).waitFor();
}

await fresh();
await page.goto("http://127.0.0.1:3000/design", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Baby blue" }).click();
await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Edit page" }).click();
await page.getByRole("button", { name: "Add stickers" }).click();
for (const kind of ["bow", "heart", "star", "flower"]) {
  await page.getByRole("button", { name: `Add ${kind} sticker` }).click();
}
await page.getByRole("button", { name: "Done" }).click();
await page.waitForTimeout(300);
await page.getByRole("heading", { name: /Good evening, Alex/ }).waitFor();
const shot = "/tmp/lifehq-shots/today-baby-blue-stickers-corners.png";
await page.screenshot({ path: shot });
copyFileSync(shot, "/opt/cursor/artifacts/today-baby-blue-stickers-corners.png");

await fresh();
await page.goto("http://127.0.0.1:3000/design", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Tiffany play" }).click();
await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.waitForTimeout(300);
await page.screenshot({ path: "/tmp/lifehq-shots/today-tiffany-play-clean.png" });
copyFileSync("/tmp/lifehq-shots/today-tiffany-play-clean.png", "/opt/cursor/artifacts/today-tiffany-play-clean.png");

await fresh();
await page.goto("http://127.0.0.1:3000/design", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Blush pink" }).click();
await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.waitForTimeout(300);
await page.screenshot({ path: "/tmp/lifehq-shots/today-blush-pink-clean.png" });
copyFileSync("/tmp/lifehq-shots/today-blush-pink-clean.png", "/opt/cursor/artifacts/today-blush-pink-clean.png");

await browser.close();
console.log("styled shots ready");

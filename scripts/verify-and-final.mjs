import { chromium } from "playwright";
import { mkdirSync, copyFileSync } from "node:fs";

const out = "/tmp/lifehq-shots/final";
const artifacts = "/opt/cursor/artifacts";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
const problems = [];

await page.goto("http://127.0.0.1:3000/sign-in", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Continue in demo" }).click();
await page.getByRole("heading", { name: /Good (morning|afternoon|evening), Alex/ }).waitFor();

await page.getByRole("button", { name: "Tap to add a glass" }).click();
await page.getByText("Glass logged.").waitFor({ timeout: 3000 }).catch(() => problems.push("water celebration missing"));
const waterText = await page.getByRole("button", { name: "Tap to add a glass" }).innerText();
if (!waterText.includes("3")) problems.push(`water did not increment: ${waterText}`);

await page.getByRole("button", { name: /Showers this week/ }).click();
const shower = await page.getByRole("button", { name: /Showers this week/ }).innerText();
if (!shower.includes("3 of 5")) problems.push(`habit did not increment: ${shower}`);

await page.getByRole("button", { name: "Add a habit" }).click();
await page.getByRole("heading", { name: "New habit" }).waitFor();
await page.getByLabel("Name").fill("Evening tea");
await page.getByRole("button", { name: "Save habit" }).click();
await page.getByRole("button", { name: /Evening tea/ }).waitFor();

await page.goto("http://127.0.0.1:3000/more", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Beauty", exact: true }).click();
await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Beauty" }).waitFor();

await page.goto("http://127.0.0.1:3000/money", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /Everyday checking/ }).click();
await page.getByRole("heading", { name: "Update Everyday checking" }).waitFor();
await page.getByLabel("Balance you last saw").fill("300");
await page.getByRole("button", { name: "Save balance" }).click();
await page.getByText("$300.00").waitFor();

await page.goto("http://127.0.0.1:3000/home", { waitUntil: "networkidle" });
await page.getByLabel("Put dishes away").check();
await page.getByText("Daily room tidy is complete.").waitFor({ timeout: 3000 }).catch(() => problems.push("routine celebration missing"));

const pages = [
  ["iphone-today", "/today"],
  ["iphone-week", "/planner/week"],
  ["iphone-appointments", "/appointments"],
  ["iphone-home", "/home"],
  ["iphone-wellness", "/wellness"],
  ["iphone-beauty", "/beauty"],
  ["iphone-vision", "/vision"],
  ["iphone-brain-dump", "/misc"],
  ["iphone-coach", "/coach"],
  ["iphone-design-studio", "/design"],
  ["iphone-money", "/money"],
  ["iphone-insights", "/insights"],
];

// fresh demo state for clean screenshots
await context.clearCookies();
await page.evaluate(() => localStorage.clear());
await page.goto("http://127.0.0.1:3000/sign-in", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Continue in demo" }).click();
await page.getByRole("heading", { name: /Good (morning|afternoon|evening), Alex/ }).waitFor();
await page.waitForTimeout(500);

for (const [name, path] of pages) {
  await page.goto(`http://127.0.0.1:3000${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
  const file = `${out}/${name}.png`;
  await page.screenshot({ path: file, fullPage: false });
  copyFileSync(file, `${artifacts}/${name}.png`);
}

await page.setViewportSize({ width: 1280, height: 800 });
await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.waitForTimeout(350);
await page.screenshot({ path: `${out}/desktop-today.png` });
copyFileSync(`${out}/desktop-today.png`, `${artifacts}/desktop-today.png`);

await page.setViewportSize({ width: 390, height: 844 });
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
// stickers must not block the water tap
await page.getByRole("button", { name: "Tap to add a glass" }).click();
await page.screenshot({ path: `${out}/today-baby-blue-stickers.png` });
copyFileSync(`${out}/today-baby-blue-stickers.png`, `${artifacts}/today-baby-blue-stickers.png`);

await page.goto("http://127.0.0.1:3000/design", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Tiffany play" }).click();
await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.waitForTimeout(350);
await page.screenshot({ path: `${out}/today-tiffany-play.png` });
copyFileSync(`${out}/today-tiffany-play.png`, `${artifacts}/today-tiffany-play.png`);

await page.goto("http://127.0.0.1:3000/design", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Blush pink" }).click();
await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.waitForTimeout(350);
await page.screenshot({ path: `${out}/today-blush-pink.png` });
copyFileSync(`${out}/today-blush-pink.png`, `${artifacts}/today-blush-pink.png`);

await browser.close();
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("verified and captured");

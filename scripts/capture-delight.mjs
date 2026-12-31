import { chromium } from "playwright";
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("/tmp/lifehq-shots", { recursive: true });
const out = "/opt/cursor/artifacts";

const browser = await chromium.launch({ channel: "chrome" });

async function demoPage(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3000/sign-in", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.goto("http://127.0.0.1:3000/sign-in", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await page.getByRole("heading", { name: /Good (morning|afternoon|evening), Alex/ }).waitFor();
  return { context, page };
}

async function shot(page, name) {
  const path = `/tmp/lifehq-shots/${name}`;
  await page.screenshot({ path, fullPage: false });
  copyFileSync(path, `${out}/${name}`);
}

const phone = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
};

const { context, page } = await demoPage(phone);
const pages = [
  ["/today", "iphone-today-delight.png"],
  ["/planner/week", "iphone-week-delight.png"],
  ["/appointments", "iphone-appointments-delight.png"],
  ["/home", "iphone-home-delight.png"],
  ["/wellness", "iphone-wellness-delight.png"],
  ["/beauty", "iphone-beauty-delight.png"],
  ["/vision", "iphone-vision-delight.png"],
  ["/misc", "iphone-brain-dump-delight.png"],
  ["/coach", "iphone-coach-delight.png"],
  ["/design", "iphone-design-studio-delight.png"],
  ["/money", "iphone-money-delight.png"],
  ["/insights", "iphone-insights-delight.png"],
  ["/more", "iphone-more-delight.png"],
];
for (const [href, name] of pages) {
  await page.goto(`http://127.0.0.1:3000${href}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  await shot(page, name);
}

await page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Tap to add a glass" }).click();
await page.getByRole("button", { name: "Log Evening stretch" }).scrollIntoViewIfNeeded();
await page.getByRole("button", { name: "Log Evening stretch" }).click();
await page.getByText("Evening stretch is done. Nice.").waitFor();
await shot(page, "iphone-today-habit-cheer.png");

await page.getByRole("button", { name: "Add a habit" }).click();
await page.getByLabel("Name").fill("Showers this week");
await shot(page, "iphone-habit-editor.png");
await page.getByRole("button", { name: "Close" }).click();

await page.getByRole("button", { name: "Update" }).first().click();
await page.getByLabel("Latest balance or note").fill("Checking last seen $300");
await shot(page, "iphone-shortcut-update.png");
await page.getByRole("button", { name: "Save" }).click();

await page.goto("http://127.0.0.1:3000/home", { waitUntil: "networkidle" });
await page.getByRole("checkbox", { name: "Dry" }).check();
await page.getByRole("checkbox", { name: "Put away" }).check();
await page.getByText("Weekly laundry is complete.").waitFor();
await shot(page, "iphone-routine-cheer.png");
await context.close();

const desktop = await demoPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await shot(desktop.page, "desktop-today-delight.png");
await desktop.context.close();

async function styled(theme, name, stickers) {
  const session = await demoPage(phone);
  await session.page.goto("http://127.0.0.1:3000/design", { waitUntil: "networkidle" });
  await session.page.getByRole("button", { name: theme }).click();
  await session.page.goto("http://127.0.0.1:3000/today", { waitUntil: "networkidle" });
  if (stickers) {
    await session.page.getByRole("button", { name: "Edit page" }).click();
    await session.page.getByRole("button", { name: "Add stickers" }).click();
    for (const kind of ["bow", "heart", "star", "flower"]) {
      await session.page.getByRole("button", { name: `Add ${kind} sticker` }).click();
    }
    await session.page.getByRole("button", { name: "Done" }).click();
    await session.page.waitForTimeout(300);
  }
  await shot(session.page, name);
  await session.context.close();
}

await styled("Baby blue", "today-baby-blue-stickers-delight.png", true);
await styled("Tiffany play", "today-tiffany-play-delight.png", false);
await styled("Blush pink", "today-blush-pink-delight.png", false);

await browser.close();
console.log("delight shots ready");

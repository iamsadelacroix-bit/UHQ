import { expect, test } from "@playwright/test";
import { openAccount } from "./account";

test.skip(!process.env.LIFEHQ_PROD, "photo reading and picture search need a signed-in account");
// The offline helper fetches on its own, out of reach of the stand-in answers below.
test.use({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });

test("a receipt photo logs a spend with Undo, and picture search fills the board", async ({ page }) => {
  await page.route("**/api/photo", (route) => route.request().method() === "GET"
    ? route.fulfill({ json: { ai: true } })
    : route.fulfill({ json: { item: { kind: "expense", title: "Corner Market", date: new Date().toLocaleDateString("en-CA"), time: null, amount: 18.4, category: "Other" } } }));
  await page.route(/\/api\/images/, (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has("src")) return route.fulfill({ path: "public/vision/vision-trip.jpg" });
    if (params.has("q")) return route.fulfill({ json: { photos: [{ id: 7, label: "Beach at dawn", by: "Ann", page: "https://www.pexels.com/photo/7", small: "https://images.pexels.com/s.jpg", large: "https://images.pexels.com/l.jpg" }] } });
    return route.fulfill({ json: { ready: true } });
  });
  await openAccount(page);
  await page.getByRole("button", { name: "Log a spend" }).click();
  const sheet = page.getByRole("dialog", { name: "Log a spend" });
  // The account remembers its answer, so a second run is not asked again.
  const agree = sheet.getByRole("button", { name: "I agree, use AI" });
  const snap = sheet.getByRole("button", { name: "Snap a receipt" });
  await expect(agree.or(snap)).toBeVisible();
  if (await agree.isVisible()) await agree.click();
  await expect(snap).toBeVisible();
  await sheet.getByLabel("Receipt photo").setInputFiles("public/vision/vision-home.jpg");
  await expect(page.getByText(/Corner Market \$18\.40 logged/)).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Corner Market")).toHaveCount(0);

  await page.goto("/vision");
  await page.getByRole("button", { name: "Add a picture" }).click();
  const pictures = page.getByRole("dialog", { name: "Add a picture" });
  await pictures.getByLabel("Search pictures").fill("beach");
  await pictures.getByRole("button", { name: "Search", exact: true }).click();
  await pictures.getByRole("button", { name: "Add picture: Beach at dawn" }).click();
  await expect(pictures).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Vision board picture" }).first()).toBeVisible();
});

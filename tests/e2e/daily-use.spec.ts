import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function demo(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Continue in demo" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening|night), Alex/ })).toBeVisible();
}

test("tapping what is happening now opens the whole day and goes back", async ({ page }) => {
  await demo(page);
  await page.getByRole("button", { name: "See your whole day" }).click();
  const day = page.getByRole("dialog", { name: "Your whole day" });
  await expect(day).toBeVisible();
  const walk = day.getByRole("checkbox", { name: "Mark Evening walk done" });
  await walk.click();
  await expect(walk).toHaveAttribute("aria-checked", "true");
  await day.getByRole("button", { name: "Back to dashboard" }).click();
  await expect(day).toHaveCount(0);
  await expect(page.getByRole("button", { name: "See your whole day" })).toBeVisible();
});

test("the add button saves a task, spending, an appointment and a note", async ({ page }) => {
  await demo(page);
  async function open(kind: string) {
    await page.locator(".add-fab").click();
    const sheet = page.getByRole("dialog", { name: "Quick add" });
    await sheet.getByRole("button", { name: kind, exact: true }).click();
    return sheet;
  }
  let sheet = await open("Spending");
  await sheet.getByRole("button", { name: /^Save/ }).click();
  await expect(sheet.getByRole("alert")).toBeVisible();
  await sheet.getByLabel("How much").fill("12.50");
  await sheet.getByLabel("What for").fill("Bakery run");
  await sheet.getByRole("button", { name: /^Save/ }).click();
  await expect(sheet).toHaveCount(0);
  await page.goto("/money/transactions");
  await expect(page.getByText("Bakery run")).toBeVisible();
  sheet = await open("Task");
  await sheet.getByRole("textbox").first().fill("Return the drill");
  await sheet.getByRole("button", { name: /^Save/ }).click();
  await page.goto("/tasks");
  await expect(page.getByText("Return the drill")).toBeVisible();
  sheet = await open("Appointment");
  await sheet.getByLabel("What is it").fill("Passport photo");
  await sheet.getByRole("button", { name: /^Save/ }).click();
  await page.goto("/appointments");
  await expect(page.getByText("Passport photo").first()).toBeVisible();
  sheet = await open("Note");
  await sheet.getByLabel("Your note").fill("Try the new trail");
  await sheet.getByRole("button", { name: /^Save/ }).click();
  await page.goto("/misc");
  await expect(page.getByText("Try the new trail")).toBeVisible();
});

test("both Sunday resets can be ticked, changed, removed and brought back", async ({ page }) => {
  await demo(page);
  await page.goto("/wellness");
  const body = page.getByRole("region", { name: "Sunday body reset" });
  const house = page.getByRole("region", { name: "Sunday house reset" });
  await expect(body).toBeVisible();
  await expect(house).toBeVisible();
  if (!(await body.getByRole("checkbox").first().isVisible())) await body.getByRole("button").first().click();
  await body.getByRole("checkbox", { name: "Stretch" }).click();
  await expect(body.getByText("1 of 3 done")).toBeVisible();

  await body.getByRole("button", { name: "Edit Sunday body reset" }).click();
  const editor = page.getByRole("dialog", { name: "Make it yours" });
  await editor.getByLabel("Name").fill("Slow Saturday");
  await editor.getByRole("button", { name: "+ Add a step" }).click();
  await editor.getByRole("textbox", { name: "Step 4" }).fill("Long bath");
  await editor.getByRole("button", { name: "Remove step 2" }).click();
  await editor.getByRole("button", { name: "Sat", exact: true }).click();
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  const mine = page.getByRole("region", { name: "Slow Saturday" });
  await expect(mine.getByText("Saturdays · 1 of 3 done")).toBeVisible();
  await expect(house).toBeVisible();

  if (!(await mine.getByRole("checkbox").first().isVisible())) await mine.getByRole("button").first().click();
  await mine.getByRole("button", { name: "Edit Slow Saturday" }).click();
  await editor.getByRole("button", { name: "Remove this routine" }).click();
  await editor.getByRole("button", { name: "Yes, remove it" }).click();
  await expect(mine).toHaveCount(0);
  await page.getByRole("button", { name: "+ Add a reset for your body" }).click();
  await page.getByRole("dialog", { name: "New routine" }).getByRole("button", { name: "Save", exact: true }).click();
  await expect(body).toBeVisible();
});

test("bills, savings and debts add, change and undo without browser pop-ups", async ({ page }) => {
  page.on("dialog", () => { throw new Error("a browser pop-up appeared"); });
  await demo(page);
  await page.goto("/money/bills");
  await page.getByRole("button", { name: "+ Add bill" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Name is still empty." })).toBeVisible();
  await page.getByLabel("Name").fill("Water bill");
  await page.getByLabel("Amount").fill("abc");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Amount needs to be an amount")).toBeVisible();
  await page.getByLabel("Amount").fill("$41.20");
  await page.getByRole("button", { name: "Save" }).click();
  const row = page.locator(".bill-row").filter({ hasText: "Water bill" });
  await expect(row.getByText(/due today/)).toBeVisible();
  await row.getByRole("button", { name: "Mark Water bill paid" }).click();
  await expect(row.getByText(/Last paid for/)).toBeVisible();
  await expect(row.getByText(/due today/)).toHaveCount(0);
  await row.getByRole("button", { name: "Undo last payment of Water bill" }).click();
  await expect(row.getByText(/due today/)).toBeVisible();

  await page.goto("/money/savings");
  await page.getByRole("button", { name: "+ Add goal" }).click();
  await page.getByLabel("What it’s for").fill("New tires");
  await page.getByLabel("How much you need").fill("400");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Add money to New tires" }).click();
  await page.getByLabel("Amount saved").fill("50");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("$50.00 of $400.00")).toBeVisible();

  await page.goto("/money/debt");
  await page.getByRole("button", { name: "Log a payment to Store card" }).click();
  await page.getByLabel("Amount paid").fill("9999");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/That is more than/)).toBeVisible();
});

const NOTE = "remind me to call Sarah tomorrow at 2 I just had a salad for lunch and I spent $18 at Trader Joe's";

test("one spoken note lands in the planner, wellness and money", async ({ page }) => {
  await page.addInitScript((said) => {
    class FakeSpeech {
      onresult: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() { setTimeout(() => this.onresult?.({ results: [[{ transcript: said }]] }), 100); }
      stop() { this.onend?.(); }
      abort() { this.onend?.(); }
    }
    Object.assign(window, { webkitSpeechRecognition: FakeSpeech, SpeechRecognition: FakeSpeech });
  }, NOTE);
  await demo(page);
  const spendable = async () => {
    await page.goto("/money");
    await expect(page.getByText(/^safe to spend today$/i)).toBeVisible();
    const words = await page.locator("body").innerText();
    return Number(words.match(/safe to spend today\s*\$([\d,.]+)/i)![1].replace(",", ""));
  };
  const before = await spendable();
  await page.getByRole("button", { name: "Just say it" }).click();
  const sheet = page.getByRole("dialog", { name: "Just say it" });
  await expect(sheet.getByRole("textbox")).toHaveValue(NOTE);
  await sheet.getByRole("button", { name: "Done talking" }).click();
  await expect(sheet.getByRole("group", { name: "Call Sarah" })).toContainText("2:00 PM");
  await expect(sheet.getByRole("group", { name: "Salad" })).toContainText("lunch");
  await expect(sheet.getByRole("group", { name: "Trader Joe's" })).toContainText("$18.00");
  await sheet.getByRole("button", { name: "Add all 3" }).click();
  await expect(page.getByText("Added to Planner, Wellness, Money")).toBeVisible();
  const after = await spendable();
  expect(after).toBeLessThan(before);
  await page.goto("/money/transactions");
  await expect(page.getByText("Trader Joe's")).toBeVisible();
  await page.goto("/tasks");
  await expect(page.getByText("Call Sarah")).toBeVisible();
  await page.goto("/wellness/meals");
  await expect(page.getByText("Salad").first()).toBeVisible();
});

test("a phone without voice typing still sorts typed words", async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { webkitSpeechRecognition: undefined, SpeechRecognition: undefined }));
  await demo(page);
  await page.getByRole("button", { name: "Just say it" }).click();
  const sheet = page.getByRole("dialog", { name: "Just say it" });
  await expect(sheet.getByText(/microphone on your keyboard/)).toBeVisible();
  await sheet.getByRole("textbox").fill("paint colors for the hallway");
  await sheet.getByRole("button", { name: "Sort it for me" }).click();
  await sheet.getByRole("button", { name: "Change", exact: true }).click();
  await sheet.getByLabel("Kind").selectOption("task");
  await sheet.getByRole("button", { name: "Add it" }).click();
  await page.goto("/tasks");
  await expect(page.getByText("Paint colors for the hallway")).toBeVisible();
});

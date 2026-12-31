import { expect, test } from "vitest";
import { emptyData } from "../src/lib/empty";
import { safeToSpend } from "../src/lib/money";
import { nextMonthDay } from "../src/lib/dates";
import { applySpendSetup, previewSpend, setupProblem, type SpendSetup } from "../src/lib/spend-setup";
import { applyPack, STARTER_PACKS } from "../src/lib/starter-packs";
import { cleanStatements, draftStatements } from "../src/lib/vision";

test("three answers become three different statements in the person's own words", () => {
  const drafts = draftStatements({ tuesday: "Slow coffee, a walk.", words: "Calm, strong and creative", more: "more time for family dinners" }, 2027);
  expect(drafts).toHaveLength(3);
  expect(new Set(drafts).size).toBe(3);
  expect(drafts[0]).toBe("My 2027 mornings feel like this: slow coffee, a walk.");
  expect(drafts[1]).toBe("Calm, strong and creative. That is how I choose to live in 2027.");
  expect(drafts[2]).toContain("family dinners.");
});

test("one answer is enough, none is not, and words may be typed without commas", () => {
  expect(draftStatements({ tuesday: "", words: "calm strong free", more: "" }, 2027)[0]).toBe("Calm, strong and free. That is how I choose to live in 2027.");
  expect(draftStatements({ tuesday: "", words: "", more: "Mom" }, 2027)).toHaveLength(3);
  expect(draftStatements({ tuesday: " ", words: ", ,", more: "" }, 2027)).toEqual([]);
  expect(draftStatements({ tuesday: "I wake up early", words: "", more: "" }, 2027)[0]).toContain(": I wake up early.");
});

test("AI statements are trimmed to three usable lines", () => {
  expect(cleanStatements(["a", 4, "", " b ", "c", "d"])).toEqual(["a", "b", "c"]);
  expect(cleanStatements("no")).toEqual([]);
});

const setup: SpendSetup = { cadence: "biweekly", payday: "2027-01-10", balance: "$1,000", bills: [{ name: "Rent", amount: "400", day: "5" }, { name: "", amount: "", day: "" }] };

test("the amount shown before saving is the amount shown after", () => {
  const data = emptyData();
  data.settings.buffer = 0;
  data.settings.planned_savings = 0;
  const shown = previewSpend(data, setup, "2026-12-31");
  expect(shown?.amount).toBe(60);
  expect(data.accounts).toHaveLength(0);
  applySpendSetup(data, setup, "2026-12-31");
  expect(safeToSpend(data, "2026-12-31").amount).toBe(60);
  expect(data.bills).toMatchObject([{ name: "Rent", due_date: "2027-01-05", repeat: "monthly" }]);
});

test("setup says plainly what is missing", () => {
  expect(setupProblem({ ...setup, payday: "" })).toMatch(/payday/);
  expect(setupProblem({ ...setup, balance: "" })).toMatch(/checking/);
  expect(setupProblem({ ...setup, balance: "-40" })).toBe("");
  expect(setupProblem({ ...setup, bills: [{ name: "Phone", amount: "50", day: "40" }] })).toMatch(/1 to 31/);
  expect(setupProblem({ ...setup, bills: [{ name: "Phone", amount: "x", day: "4" }] })).toMatch(/amount/);
  expect(setupProblem({ cadence: "semimonthly", payday: "", bills: [] })).toBe("");
});

test("a bill on the 31st lands on the last day of a short month", () => {
  expect(nextMonthDay(31, "2027-02-03")).toBe("2027-02-28");
  expect(nextMonthDay(3, "2027-02-03")).toBe("2027-02-03");
  expect(nextMonthDay(2, "2027-12-03")).toBe("2028-01-02");
});

test("each starter pack adds three habits and a morning routine, once", () => {
  for (const pack of STARTER_PACKS) {
    const data = emptyData();
    applyPack(data, pack.id);
    applyPack(data, pack.id);
    expect(data.settings.prefs.habits).toHaveLength(3);
    expect(data.routines.filter((row) => row.title === "Morning routine")).toHaveLength(1);
    expect(data.routine_items).toHaveLength(pack.morning.length);
  }
  const data = emptyData();
  applyPack(data, "");
  expect(data.settings.prefs.habits).toHaveLength(0);
});

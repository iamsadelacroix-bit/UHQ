import { describe, expect, it } from "vitest";
import { parseNote } from "../src/lib/parse-note";

const today = "2026-12-31"; // a Thursday
const read = (text: string) => parseNote(text, today, "13:10", ["Groceries", "Dining", "Transport", "Other"]);
const brief = (text: string) => read(text).map((i) => [i.kind, i.title, i.date, i.time, i.amount]);

describe("parseNote", () => {
  const expected = [
    ["task", "Call Sarah", "2027-01-01", "14:00", null],
    ["meal", "Salad", today, null, null],
    ["expense", "Trader Joe's", today, null, 18],
  ];
  it("sorts one spoken note into three places", () => {
    expect(brief("Remind me to call Sarah tomorrow at 2, I just had a salad for lunch, and I spent $18 at Trader Joe's.")).toEqual(expected);
    expect(read("I just had a salad for lunch")[0].meal).toBe("lunch");
    expect(read("I spent $18 at Trader Joe’s")[0].category).toBe("Groceries");
  });
  it("works when speech has no punctuation or symbols", () => {
    expect(brief("remind me to call Sarah tomorrow at 2 I just had a salad for lunch and I spent eighteen dollars at Trader Joe's")).toEqual(expected);
    expect(brief("remind me to call Sarah tomorrow at 2:00 p.m. I spent twenty five dollars on gas")).toEqual([
      ["task", "Call Sarah", "2027-01-01", "14:00", null], ["expense", "Gas", today, null, 25],
    ]);
  });
  it("reads days and times", () => {
    expect(brief("nails Friday at 2, spent $14 on lunch, call the bank tomorrow")).toEqual([
      ["appointment", "Nails", "2027-01-01", "14:00", null], ["expense", "Lunch", today, null, 14], ["task", "Call the bank", "2027-01-01", null, null],
    ]);
    expect(brief("dentist appointment on January 12th at 9:30 am")).toEqual([["appointment", "Dentist appointment", "2027-01-12", "09:30", null]]);
    expect(brief("take out the trash tonight at 8")).toEqual([["task", "Take out the trash", today, "20:00", null]]);
    expect(brief("I need to renew my license in two weeks")).toEqual([["task", "Renew my license", "2027-01-14", null, null]]);
  });
  it("keeps money that is still owed as a task, not spending", () => {
    expect(brief("I need to pay $50 to the electric company Monday")[0].slice(0, 3)).toEqual(["task", "Pay $50 to the electric company", "2027-01-04"]);
    expect(brief("pay rent tomorrow")[0][0]).toBe("task");
  });
  it("does not split a shopping list or mistake a chat for food", () => {
    expect(brief("buy eggs, milk and bread tomorrow")).toEqual([["task", "Buy eggs, milk and bread", "2027-01-01", null, null]]);
    expect(brief("I had a great idea about the bedroom")[0][0]).toBe("note");
  });
  it("counts water and keeps loose thoughts", () => {
    expect(brief("I drank two glasses of water")).toEqual([["water", "Water", today, null, 2]]);
    expect(brief("paint colors for the hallway")).toEqual([["note", "Paint colors for the hallway", today, null, null]]);
    expect(read("  ...  ")).toEqual([]);
  });
  it("handles amounts with cents and commas", () => {
    expect(brief("I paid $1,240.50 for tires")).toEqual([["expense", "Tires", today, null, 1240.5]]);
  });
});

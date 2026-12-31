import { describe, expect, it } from "vitest";
import { diffLifeData, mergePatches, patchIsEmpty } from "../src/lib/diff";
import { emptyData } from "../src/lib/empty";
import { validateImport } from "../src/lib/import-sync";
import { formatTime } from "../src/lib/dates";
import { formatMoney } from "../src/lib/money";
import { isOwnerIdentity } from "../src/lib/config";
import { isBlockedAddress } from "../src/lib/safe-fetch";
import { sampleData } from "../src/lib/sample";

describe("change patches", () => {
  it("records only changed rows and explicit deletes", () => {
    const before = emptyData();
    const after = emptyData();
    after.tasks = [{
      id: "t1", title: "Pay rent", notes: "", date: "2026-12-30", start: null, end: null, priority_rank: null,
      done: false, hub_tag: "home", repeat_rule: "none", due_date: "2026-12-30", completed_at: null, updated_at: "now",
    }];
    const created = diffLifeData(before, after);
    expect(created.upserts.tasks).toHaveLength(1);
    expect(created.deletes.tasks).toBeUndefined();

    const removed = diffLifeData(after, before);
    expect(removed.deletes.tasks).toEqual(["t1"]);
    expect(patchIsEmpty(diffLifeData(after, after))).toBe(true);
  });

  it("keeps a later edit when two patches merge", () => {
    const first = diffLifeData(emptyData(), { ...emptyData(), tasks: [{
      id: "t1", title: "One", notes: "", date: null, start: null, end: null, priority_rank: null,
      done: false, hub_tag: null, repeat_rule: "none", due_date: null, completed_at: null, updated_at: "1",
    }] });
    const secondBase = emptyData();
    secondBase.tasks = first.upserts.tasks as never;
    const second = diffLifeData(secondBase, { ...secondBase, tasks: [{ ...secondBase.tasks[0], title: "Two" }] });
    const merged = mergePatches(first, second);
    expect(merged.upserts.tasks?.[0].title).toBe("Two");
  });
});

describe("import validation", () => {
  it("rejects bad rows instead of skipping them", () => {
    const result = validateImport({ transactions: [{ date: "nope", amount: "x", description: "" }] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failures.length).toBeGreaterThan(0);
  });

  it("accepts appointments, routines, beauty, vision, and brain dump", () => {
    const result = validateImport({
      appointments: [{ title: "Dental cleaning", date: "2027-01-04" }],
      routines: [{ title: "Sunday reset", cadence: "weekly", items: ["Plan the week"] }],
      beauty: [{ name: "Brows", interval_unit: "weeks" }],
      vision: [{ year: 2027, body: "Keep a steadier week." }],
      brain_dump: [{ body: "Ask about market hours" }],
    });
    expect(result.ok).toBe(true);
  });

  it("accepts bills, debts, and notes", () => {
    const result = validateImport({
      bills: [{ name: "Phone", amount: 35, due_date: "2026-12-31" }],
      debts: [{ creditor: "Store card", current_balance: 310 }],
      notes: [{ kind: "briefing", body: "Water is on track." }],
    });
    expect(result.ok).toBe(true);
  });
});

describe("display", () => {
  it("formats money and 12-hour time", () => {
    expect(formatMoney(1234.5)).toBe("$1,234.50");
    expect(formatMoney(-20)).toBe("-$20.00");
    expect(formatTime("15:00")).toBe("3:00 PM");
    expect(formatTime("09:05")).toBe("9:05 AM");
  });
});

describe("owner gate for password users", () => {
  it("allows the owner email without a Google id", () => {
    process.env.OWNER_EMAIL = "owner@example.com";
    process.env.OWNER_GOOGLE_ID = "google-1";
    expect(isOwnerIdentity("owner@example.com", null, "email")).toBe(true);
    expect(isOwnerIdentity("owner@example.com", "other", "google")).toBe(false);
    delete process.env.OWNER_EMAIL;
    delete process.env.OWNER_GOOGLE_ID;
  });
});

describe("ssrf guard", () => {
  it("blocks private addresses", () => {
    expect(isBlockedAddress("127.0.0.1")).toBe(true);
    expect(isBlockedAddress("10.0.0.4")).toBe(true);
    expect(isBlockedAddress("192.168.1.9")).toBe(true);
    expect(isBlockedAddress("8.8.8.8")).toBe(false);
  });
});

describe("sample data", () => {
  it("drops the Example prefix and uses weekly modest pay", () => {
    const data = sampleData("2026-12-30");
    expect(data.tasks.every((task) => !task.title.startsWith("Example:"))).toBe(true);
    expect(data.settings.payday_cadence).toBe("weekly");
    expect(data.settings.expected_pay).toBe(412);
  });
});

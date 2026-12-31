import { describe, expect, it } from "vitest";
import { generateBriefing } from "../src/lib/briefings";
import { isOwnerIdentity, productionReady } from "../src/lib/config";
import { dedupeImport, guessMapping, mapRows, parseCsv } from "../src/lib/csv";
import { addDays, startOfWeek } from "../src/lib/dates";
import { emptyData } from "../src/lib/empty";
import { parseIcs, isPrivateHost } from "../src/lib/ics";
import { PATTERN_DAYS_NEEDED, shortSleepSpendPattern } from "../src/lib/insights";
import { importHash, safeToSpend } from "../src/lib/money";
import { applyDataPatch } from "../src/lib/diff";
import { sampleData } from "../src/lib/sample";
import { beautyDueSoon, headsUp, nextBeautyDate } from "../src/lib/life";
import { layoutFor, defaultPrefs } from "../src/lib/prefs";
import { normalizeLifeData } from "../src/lib/normalize";
import { buildBackup, moneyCsv, parseBackup, trackersCsv } from "../src/lib/backup";
import { passwordProblem } from "../src/lib/password";

describe("dates", () => {
  it("starts weeks on Monday by default", () => {
    expect(startOfWeek("2026-12-30", "monday")).toBe("2026-12-28");
    expect(startOfWeek("2026-12-30", "sunday")).toBe("2026-12-27");
  });
});

describe("safe to spend", () => {
  it("returns null amount when payday is missing", () => {
    const data = emptyData();
    data.accounts.push({
      id: "a", name: "Checking", type: "checking", balance: 200, as_of: "2026-12-30",
      institution: "", plaid_item_id: null, plaid_account_id: null, updated_at: "",
    });
    expect(safeToSpend(data, "2026-12-30").amount).toBeNull();
  });

  it("divides leftover cash by days until payday", () => {
    const data = sampleData("2026-12-30");
    data.settings.payday_cadence = "weekly";
    data.settings.payday_weekday = 5;
    data.settings.planned_savings = 0;
    data.settings.buffer = 0;
    data.bills = [];
    data.debts = [];
    data.accounts = [{
      id: "a", name: "Checking", type: "checking", balance: 300, as_of: "2026-12-30",
      institution: "", plaid_item_id: null, plaid_account_id: null, updated_at: "",
    }];
    const result = safeToSpend(data, "2026-12-30");
    expect(result.payday).toBe("2027-01-01");
    expect(result.days).toBe(2);
    expect(result.amount).toBe(150);
  });

  it("shows zero and an over-plan amount when leftover is negative", () => {
    const data = emptyData();
    data.settings.payday_cadence = "weekly";
    data.settings.payday_weekday = 4;
    data.settings.buffer = 0;
    data.accounts = [{
      id: "a", name: "Checking", type: "checking", balance: 10, as_of: "2026-12-30",
      institution: "", plaid_item_id: null, plaid_account_id: null, updated_at: "",
    }];
    data.bills = [{
      id: "b", name: "Rent", amount: 40, amount_varies: false, due_date: "2026-12-30",
      repeat: "monthly", autopay: false, paid_dates: [], updated_at: "",
    }];
    const result = safeToSpend(data, "2026-12-30");
    expect(result.amount).toBe(0);
    expect(result.overBy).toBeGreaterThan(0);
  });
});

describe("csv import", () => {
  it("maps rows and skips duplicates", () => {
    const csv = "Date,Description,Amount\n12/30/2026,Cafe,-6.50\n12/30/2026,Cafe,-6.50\n";
    const parsed = parseCsv(csv);
    const mapping = guessMapping(parsed.headers);
    const rows = mapRows(parsed.rows, mapping);
    expect(rows.parsed).toHaveLength(2);
    const first = dedupeImport(rows.parsed, [], [], "acct");
    expect(first.added).toHaveLength(1);
    expect(first.skipped).toBe(1);
    const again = dedupeImport(rows.parsed, first.added.map((row, i) => ({ ...row, id: String(i), updated_at: "" })), [], "acct");
    expect(again.added).toHaveLength(0);
    expect(again.skipped).toBe(2);
  });

  it("builds a stable import hash", () => {
    expect(importHash("Checking", "2026-12-30", -6.5, "Cafe")).toBe("Checking|2026-12-30|-6.50|cafe");
  });
});

describe("ics", () => {
  it("parses events and blocks private hosts", () => {
    const events = parseIcs("BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:1\nSUMMARY:Standup\nDTSTART:20261230T093000\nDTEND:20261230T095000\nEND:VEVENT\nEND:VCALENDAR\n");
    expect(events[0]).toMatchObject({ title: "Standup", date: "2026-12-30", start: "09:30", end: "09:50" });
    expect(isPrivateHost("127.0.0.1")).toBe(true);
    expect(isPrivateHost("calendar.example.com")).toBe(false);
  });
});

describe("briefings and insights", () => {
  it("fills a morning briefing from templates", () => {
    const text = generateBriefing(sampleData("2026-12-30"), "morning", "2026-12-30");
    expect(text).toContain("Good morning, Alex");
    expect(text).toContain("Safe to spend");
  });

  it("holds pattern cards until enough days exist", () => {
    const result = shortSleepSpendPattern(sampleData("2026-12-30"), "2026-12-30");
    expect(result.ready).toBe(false);
    expect(result.needed).toBe(PATTERN_DAYS_NEEDED);
    expect(result.message).toContain("Not enough days yet");
  });
});

describe("owner gate", () => {
  it("fails closed without a configured owner email", () => {
    const previous = process.env.OWNER_EMAIL;
    delete process.env.OWNER_EMAIL;
    expect(isOwnerIdentity("anyone@example.com", "123")).toBe(false);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
    expect(productionReady().ok).toBe(false);
    if (previous) process.env.OWNER_EMAIL = previous;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  it("allows only the configured owner", () => {
    process.env.OWNER_EMAIL = "owner@example.com";
    expect(isOwnerIdentity("owner@example.com", null)).toBe(true);
    expect(isOwnerIdentity("other@example.com", null)).toBe(false);
    delete process.env.OWNER_EMAIL;
  });
});

describe("life planning", () => {
  it("recalculates the next beauty date from the last done day", () => {
    expect(nextBeautyDate({
      id: "b", name: "Brows", last_done: "2026-12-01", interval_count: 3, interval_unit: "weeks",
      cost: null, provider: "", notes: "", updated_at: "",
    })).toBe("2026-12-22");
    const due = beautyDueSoon(sampleData("2026-12-30").beauty_items, "2026-12-30");
    expect(due.length).toBeGreaterThan(0);
  });

  it("flags an overlapping appointment and keeps page defaults", () => {
    const data = sampleData("2026-12-30");
    data.appointments.push({
      id: "a1", title: "Call", kind: "Work", date: "2026-12-30", start: "11:15", end: "11:45",
      provider: "", place: "", address: "", phone: "", notes: "", reminder_min: null, updated_at: "",
    });
    expect(headsUp(data, "2026-12-30").some((flag) => flag.message.includes("overlaps"))).toBe(true);
    expect(layoutFor(defaultPrefs(), "today").sections.length).toBeGreaterThan(5);
  });
});

describe("queued changes", () => {
  it("keeps an unfinished setup save visible after a reload", () => {
    const data = sampleData("2026-12-30");
    data.settings.setup_completed = false;
    const next = applyDataPatch(data, {
      settings: { ...data.settings, setup_completed: true, display_name: "Sam" },
      upserts: {},
      deletes: {},
    });
    expect(next.settings.setup_completed).toBe(true);
    expect(next.settings.display_name).toBe("Sam");
  });
});

describe("sample data", () => {
  it("uses invented example content only", () => {
    const data = sampleData("2026-12-30");
    expect(data.settings.display_name).toBe("Alex");
    expect(data.tasks.every((task) => !task.title.startsWith("Example:"))).toBe(true);
    expect(addDays("2026-12-30", 1)).toBe("2026-12-31");
    expect(data.checkins.length).toBeGreaterThanOrEqual(59);
    expect(data.transactions.length).toBeGreaterThan(40);
    expect(data.coach_messages.length).toBeGreaterThan(2);
    expect(data.vision_items.some((item) => item.kind === "image" && item.image_url.startsWith("/vision/"))).toBe(true);
    expect(data.settings.prefs.habits.length).toBeGreaterThan(0);
  });
});

describe("saved numbers", () => {
  it("turns database numeric strings into numbers before totals run", () => {
    const data = emptyData();
    data.settings.water_goal = "8" as unknown as number;
    data.accounts.push({
      id: "a", name: "Checking", type: "checking", balance: "286.4" as unknown as number, as_of: "2026-12-30",
      institution: "", plaid_item_id: null, plaid_account_id: null, updated_at: "",
    });
    data.bills.push({
      id: "b", name: "Phone", amount: "35" as unknown as number, amount_varies: false, due_date: "2026-12-31",
      repeat: "monthly", autopay: false, paid_dates: [], updated_at: "",
    });
    const next = normalizeLifeData(data);
    expect(next.settings.water_goal).toBe(8);
    expect(next.accounts[0].balance).toBe(286.4);
    expect(next.bills[0].amount).toBe(35);
    expect(next.bills.reduce((sum, bill) => sum + bill.amount, 0).toFixed(0)).toBe("35");
  });
});

describe("password rules", () => {
  it("requires 8 characters and a matching confirmation", () => {
    expect(passwordProblem("short", "short")).toBe("Use at least 8 characters.");
    expect(passwordProblem("long-enough", "different")).toBe("The two passwords do not match.");
    expect(passwordProblem("long-enough", "long-enough")).toBeNull();
  });
});

describe("backup", () => {
  it("round-trips a backup, strips another user's id, and rejects a broken file", () => {
    const data = sampleData("2026-12-31");
    data.tasks.push({
      id: "task-backup", title: "Keep me", notes: "", date: null, start: null, end: null,
      priority_rank: null, done: false, hub_tag: null, repeat_rule: "none", due_date: null,
      completed_at: null, updated_at: "",
    });
    const backup = buildBackup(data, "2026-12-31T00:00:00.000Z");
    const parsed = parseBackup(JSON.parse(JSON.stringify({ ...backup, data: { ...backup.data, user_id: "someone-else" } })));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.tasks.some((task) => task.id === "task-backup")).toBe(true);
      expect(JSON.stringify(parsed.data)).not.toContain("someone-else");
    }
    expect(parseBackup({ app: "life-hq", version: 2, data }).ok).toBe(false);
    expect(parseBackup({ app: "life-hq", version: 1, data: { settings: {}, tasks: [{ title: "no id" }] } }).ok).toBe(false);
    expect(moneyCsv(data)).toContain("record_type");
    expect(trackersCsv(data)).toContain("checkin");
  });
});

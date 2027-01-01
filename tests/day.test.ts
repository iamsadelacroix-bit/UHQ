import { describe, expect, it } from "vitest";
import { generateBriefing } from "../src/lib/briefings";
import { mergeFeed } from "../src/lib/calendar-feed";
import { dayItems, daySchedule, dayToClose, moveTask, openItems, toggleItem, toggleMissed } from "../src/lib/day";
import { emptyData } from "../src/lib/empty";
import { dayRoutine, dayRoutineDraft, saveDayRoutine, toggleStep } from "../src/lib/routines";
import { nextAfter, toggleTask } from "../src/lib/tasks";
import type { LifeData, Task } from "../src/lib/types";

const day = "2026-12-31";
const task = (over: Partial<Task>): Task => ({ id: "t", title: "Task", notes: "", date: day, start: null, end: null, priority_rank: null, done: false, hub_tag: null, repeat_rule: "none", due_date: day, completed_at: null, updated_at: "", ...over });
const withTasks = (...tasks: Task[]): LifeData => ({ ...emptyData(), tasks });
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe("the whole day", () => {
  it("splits the day around the clock and keeps every later item", () => {
    const data = withTasks(
      task({ id: "gym", start: "08:00", end: "09:00" }),
      task({ id: "shift", start: "16:00", end: "21:00" }),
      task({ id: "walk", start: "21:15" }),
      task({ id: "read", start: "22:30" }),
      task({ id: "laundry" }),
      task({ id: "other day", date: "2027-01-01", due_date: "2027-01-01" }),
    );
    const result = daySchedule(data, day, "19:03");
    expect([ids(result.earlier), ids(result.now), ids(result.later), ids(result.anytime)]).toEqual([["gym"], ["shift"], ["walk", "read"], ["laundry"]]);
  });

  it("gives something without an end time an hour", () => {
    const data = withTasks(task({ id: "call", start: "10:00" }));
    expect(ids(daySchedule(data, day, "10:59").now)).toEqual(["call"]);
    expect(ids(daySchedule(data, day, "11:00").earlier)).toEqual(["call"]);
  });

  it("keeps a late shift going until midnight", () => {
    expect(ids(daySchedule(withTasks(task({ id: "night", start: "22:00", end: "06:00" })), day, "23:30").now)).toEqual(["night"]);
  });

  it("moves a finished task out of now", () => {
    expect(ids(daySchedule(withTasks(task({ id: "shift", start: "16:00", end: "21:00", done: true })), day, "18:00").earlier)).toEqual(["shift"]);
  });
});

describe("repeating tasks", () => {
  it("adds the next one when ticked and removes it when unticked", () => {
    const data = withTasks(task({ repeat_rule: "weekly" }));
    toggleTask(data, "t", day);
    expect(data.tasks.filter((row) => !row.done).map((row) => row.date)).toEqual(["2027-01-07"]);
    toggleTask(data, "t", day);
    expect(data.tasks).toHaveLength(1);
    expect(data.tasks[0].done).toBe(false);
  });

  it("never schedules the next one in the past", () => {
    expect(nextAfter(task({ repeat_rule: "daily", date: "2026-12-20" }), day)).toBe(day);
  });
});

const shift = (over = {}) => ({ uid: "work-1", title: "Starbees", date: day, start: "14:00", end: "22:00", location: "", ...over });
const withShift = () => {
  const data = emptyData();
  mergeFeed(data, [shift()], "2026-12-01");
  return data;
};

describe("checking off the day", () => {
  it("keeps a linked shift checked off when its calendar updates, and opens it again if it moves", () => {
    const data = withShift();
    toggleItem(data, "event", data.calendar_events[0].id, day);
    expect(dayItems(data, day)[0].done).toBe(true);
    mergeFeed(data, [shift({ end: "23:00" })], "2026-12-01");
    expect(dayItems(data, day)[0].done).toBe(true);
    mergeFeed(data, [shift({ date: "2027-01-02" })], "2026-12-01");
    expect(dayItems(data, "2027-01-02")[0].done).toBe(false);
  });

  it("unticks, and tells done apart from didn't happen", () => {
    const data = withShift();
    const id = data.calendar_events[0].id;
    toggleMissed(data, "event", id);
    expect(dayItems(data, day)[0]).toMatchObject({ done: false, missed: true });
    expect(openItems(data, day)).toHaveLength(0);
    toggleItem(data, "event", id, day);
    expect(dayItems(data, day)[0]).toMatchObject({ done: true, missed: false });
    toggleItem(data, "event", id, day);
    expect(openItems(data, day)).toHaveLength(1);
  });

  it("holds tomorrow back in the evening until today is checked off, and never blocks planning ahead", () => {
    const data = withShift();
    expect(dayToClose(data, "2027-01-01", day, "12:00")).toBeNull();
    expect(dayToClose(data, "2027-01-01", day, "20:00")).toBe(day);
    expect(dayToClose(data, "2027-01-02", day, "20:00")).toBeNull();
    expect(dayToClose(data, "2036-06-01", day, "20:00")).toBeNull();
    expect(dayToClose(data, "2027-01-01", "2027-01-01", "08:00")).toBe(day);
    toggleItem(data, "event", data.calendar_events[0].id, day);
    expect(dayToClose(data, "2027-01-01", day, "20:00")).toBeNull();
    expect(dayToClose(data, "2027-01-01", "2027-01-01", "08:00")).toBeNull();
  });

  it("moves an unfinished task forward, never into the past", () => {
    const data = withTasks(task({ id: "study" }));
    moveTask(data, "study", day);
    expect(data.tasks[0]).toMatchObject({ date: "2027-01-01", due_date: "2027-01-01" });
    const late = withTasks(task({ id: "study", date: "2026-12-20" }));
    moveTask(late, "study", day);
    expect(late.tasks[0].date).toBe(day);
  });
});

describe("the briefings", () => {
  it("puts the morning routine before the shift and leaves out what is not due", () => {
    const data = withShift();
    data.settings.display_name = "Sade";
    saveDayRoutine(data, "morning", dayRoutineDraft("morning"));
    const text = generateBriefing(data, "morning", day, "08:00");
    expect(text).toContain("Good morning, Sade. Here is Dec 31.");
    expect(text).toContain("Schedule: Morning routine; 2:00 PM Starbees");
    expect(text).not.toMatch(/Due today|Bills|check-in/);
    for (const label of ["Safe to spend", "Next payday", "Important email"]) expect(text).toContain(label);
    data.bills.push({ id: "b", name: "Rent", amount: 900, amount_varies: false, due_date: "2027-01-03", repeat: "monthly", autopay: false, paid_dates: [], updated_at: "" });
    expect(generateBriefing(data, "morning", day, "08:00")).toContain("Bills in 3 days: Rent");
  });

  it("gathers the whole evening and drops each thing as it is done", () => {
    const data = withShift();
    data.tasks.push(task({ id: "asvab", title: "Study for the ASVAB" }));
    saveDayRoutine(data, "night", dayRoutineDraft("night"));
    const before = generateBriefing(data, "afternoon", day, "18:00");
    for (const part of ["Starbees", "Study for the ASVAB", "Night routine: Tidy up", "Water so far"]) expect(before).toContain(part);
    expect(before).not.toContain("check-in");
    const night = dayRoutine(data, "night")!;
    for (const step of data.routine_items) toggleStep(data, night.id, step.id, day);
    toggleItem(data, "task", "asvab", day);
    toggleItem(data, "event", data.calendar_events[0].id, day);
    const after = generateBriefing(data, "afternoon", day, "22:30");
    expect(after).toContain("Night routine: Done.");
    expect(after).toContain("Schedule for today: All checked off.");
    expect(after).not.toContain("ASVAB");
  });
});

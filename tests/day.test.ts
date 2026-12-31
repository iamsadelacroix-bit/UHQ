import { describe, expect, it } from "vitest";
import { daySchedule } from "../src/lib/day";
import { emptyData } from "../src/lib/empty";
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

import { describe, expect, it } from "vitest";
import { emptyData } from "../src/lib/empty";
import { draftFrom, hideReset, progressOf, removeRoutine, resetSlots, RESETS, saveRoutine, stepsOf, toggleStep } from "../src/lib/routines";

const sunday = "2027-01-03";
function withReset() {
  const data = emptyData();
  const id = saveRoutine(data, { title: "Sunday body reset", area: "care", cadence: "weekly", weekdays: [0], steps: RESETS.care.steps.map((title) => ({ title })) }, "care");
  return { data, id, routine: () => data.routines.find((row) => row.id === id)! };
}

describe("Sunday resets", () => {
  it("offers a body and a house reset to someone new", () => {
    expect(resetSlots(emptyData())).toEqual([{ slot: "care", routine: null, hidden: false }, { slot: "home", routine: null, hidden: false }]);
  });

  it("finds resets the person already has, without changing them", () => {
    const data = emptyData();
    data.routines.push({ id: "old", title: "Sunday reset", area: "home", cadence: "weekly", weekdays: [0], notes: "", updated_at: "" });
    expect(resetSlots(data)[1].routine?.title).toBe("Sunday reset");
  });

  it("keeps ticks on steps that stay when the reset is edited", () => {
    const { data, id, routine } = withReset();
    const [stretch, moisturize] = stepsOf(data, id);
    toggleStep(data, id, stretch.id, sunday);
    toggleStep(data, id, moisturize.id, sunday);
    const edit = draftFrom({ data, routine: routine() });
    saveRoutine(data, { ...edit, title: "My slow Sunday", steps: [{ title: "Long bath" }, { ...edit.steps[0], title: "Yoga" }] }, "care");
    expect(progressOf(data, routine(), sunday).steps.map(({ title, done }) => [title, done])).toEqual([["Long bath", false], ["Yoga", true]]);
    expect(data.routine_checks).toHaveLength(1);
  });

  it("still knows which one is the reset after it is renamed", () => {
    const { data, id } = withReset();
    saveRoutine(data, { ...draftFrom({ data, routine: data.routines[0] }), title: "Slow morning" }, "care");
    expect(resetSlots(data)[0].routine?.id).toBe(id);
  });

  it("says when the last step finishes it, and starts fresh the next week", () => {
    const { data, id, routine } = withReset();
    const finished = stepsOf(data, id).map((step) => toggleStep(data, id, step.id, sunday));
    expect(finished).toEqual([false, false, true]);
    expect(progressOf(data, routine(), "2027-01-10").done).toBe(0);
  });

  it("stays gone once it is removed", () => {
    const { data, id } = withReset();
    toggleStep(data, id, stepsOf(data, id)[0].id, sunday);
    removeRoutine(data, id);
    hideReset(data, "care");
    expect([data.routines, data.routine_items, data.routine_checks]).toEqual([[], [], []]);
    expect(resetSlots(data)[0]).toEqual({ slot: "care", routine: null, hidden: true });
  });
});

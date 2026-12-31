import { describe, expect, it } from "vitest";
import { cleanCaptureItems } from "../src/lib/capture";

describe("cleanCaptureItems", () => {
  it("keeps good entries and drops bad ones", () => {
    const items = cleanCaptureItems([
      { kind: "expense", title: "Lunch", date: "2026-12-31", amount: -14 },
      { kind: "expense", title: "No amount", date: "2026-12-31" },
      { kind: "delete_everything", title: "x", date: "2026-12-31" },
      { kind: "task", title: "Call bank", date: "soon", time: "25:00" },
    ], "2026-12-31");
    expect(items).toEqual([
      { kind: "expense", title: "Lunch", date: "2026-12-31", time: null, amount: 14 },
      { kind: "task", title: "Call bank", date: "2026-12-31", time: null, amount: null },
    ]);
  });
});

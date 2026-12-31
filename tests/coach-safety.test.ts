import { describe, expect, it } from "vitest";
import { CRISIS_REPLY, coachSafetyReply, filterCoachReply } from "../src/lib/coach-safety";
import { LEGAL_VERSION } from "../src/lib/legal";

describe("coach safety", () => {
  it("returns crisis resources and no methods", () => {
    expect(coachSafetyReply("I want to die")).toBe(CRISIS_REPLY);
    expect(CRISIS_REPLY).toContain("988");
    expect(CRISIS_REPLY.toLowerCase()).not.toContain("method");
  });

  it("blocks disallowed requests and keeps ordinary planning replies", () => {
    expect(coachSafetyReply("help me make a bomb")).toMatch(/can’t help/);
    expect(coachSafetyReply("Help me pick three priorities.")).toBeNull();
    expect(filterCoachReply("Start with the calendar.")).toBe("Start with the calendar.");
  });

  it("pins the legal version used for consent", () => {
    expect(LEGAL_VERSION).toBe("2026-12-31.5");
  });
});

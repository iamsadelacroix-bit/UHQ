import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { briefingTypeForClock, generateBriefing } from "../src/lib/briefings";
import { sampleData } from "../src/lib/sample";
import { countdownLabel, formatClock, greeting, hourInZone, minutesUntil, nowTime, todayISO } from "../src/lib/dates";

describe("live clock", () => {
  const evening = new Date("2026-12-31T00:03:00.000Z");
  const later = new Date("2026-12-31T03:49:00.000Z");
  const nextMorning = new Date("2026-12-31T13:10:00.000Z");

  it("keeps a New York evening current from 7:03 PM to 10:49 PM", () => {
    expect(todayISO(evening, "America/New_York")).toBe("2026-12-30");
    expect(nowTime(evening, "America/New_York")).toBe("19:03");
    expect(hourInZone(evening, "America/New_York")).toBe(19);
    expect(greeting(evening, "America/New_York")).toBe("Good evening");
    expect(formatClock(evening, "America/New_York")).toBe("7:03 PM");

    expect(todayISO(later, "America/New_York")).toBe("2026-12-30");
    expect(nowTime(later, "America/New_York")).toBe("22:49");
    expect(greeting(later, "America/New_York")).toBe("Good night");
    expect(formatClock(later, "America/New_York")).toBe("10:49 PM");
    expect(briefingTypeForClock(nowTime(later, "America/New_York"))).toBe("afternoon");
    expect(briefingTypeForClock("14:00")).toBe("morning");
  });

  it("rolls the day and greeting forward in the user's own zone", () => {
    expect(todayISO(nextMorning, "America/New_York")).toBe("2026-12-31");
    expect(greeting(nextMorning, "America/New_York")).toBe("Good morning");
    expect(todayISO(later, "Pacific/Honolulu")).toBe("2026-12-30");
    expect(todayISO(new Date("2026-12-31T09:30:00.000Z"), "Pacific/Honolulu")).toBe("2026-12-30");
    expect(todayISO(new Date("2026-12-31T10:30:00.000Z"), "Pacific/Honolulu")).toBe("2026-12-31");
  });

  it("counts down to the next timed plan", () => {
    expect(minutesUntil("21:15", "19:03")).toBe(132);
    expect(countdownLabel(132)).toBe("in 2 hr 12 min");
    expect(countdownLabel(minutesUntil("21:15", "22:49"))).toBe("now");
  });

  it("writes the evening briefing from what is still open", () => {
    const data = sampleData("2026-12-30");
    expect(generateBriefing(data, "afternoon", "2026-12-30", "19:03")).toContain("9:15 PM Evening walk");
    expect(generateBriefing(data, "afternoon", "2026-12-30", "19:03")).toContain("Good evening, Alex.");
    data.tasks.find((task) => task.title === "Evening walk")!.done = true;
    expect(generateBriefing(data, "afternoon", "2026-12-30", "22:49")).not.toContain("Evening walk");
    expect(generateBriefing(data, "morning", "2026-12-31", "08:10")).toContain("Here is Dec 31");
  });
});

describe("service worker freshness", () => {
  it("asks the network before using a cached page or asset", () => {
    const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
    expect(source).toContain('cache: "no-store"');
    expect(source).toContain("networkFirst");
    expect(source.indexOf("await fetch(request")).toBeLessThan(source.indexOf("caches.match(request)"));
    expect(source).toContain('url.pathname.startsWith("/api/")');
    expect(source).toContain("event.respondWith(networkFirst(request, isCacheable(url, request)))");
  });
});

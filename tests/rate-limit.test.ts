import { describe, expect, it } from "vitest";
import { rateLimit, resetRateLimits } from "../src/lib/rate-limit";
import { sampleData } from "../src/lib/sample";

describe("rate limit", () => {
  it("blocks a key after the allowed attempts and recovers after the window", () => {
    resetRateLimits();
    const start = 1_000_000;
    expect(rateLimit("password:local", 2, 1000, start)).toBe(true);
    expect(rateLimit("password:local", 2, 1000, start + 10)).toBe(true);
    expect(rateLimit("password:local", 2, 1000, start + 20)).toBe(false);
    expect(rateLimit("password:other", 2, 1000, start + 20)).toBe(true);
    expect(rateLimit("password:local", 2, 1000, start + 1200)).toBe(true);
  });
});

describe("sample data", () => {
  it("uses a demo name and does not include the owner", () => {
    const data = sampleData("2026-12-31");
    expect(data.settings.display_name).toBe("Alex");
    expect(JSON.stringify(data)).not.toMatch(/Sadé|Sade/);
  });
});

import { describe, expect, it } from "vitest";
import { captchaRejected, captchaRequired } from "../src/lib/captcha";
import { COACH_GLOBAL_DAILY_CAP_DEFAULT, COACH_RESTING_MESSAGE, coachGlobalDailyCap } from "../src/lib/coach-limits";
import { storageUserLimitBytes } from "../src/lib/storage-limits";

describe("public launch limits", () => {
  it("treats missing Turnstile keys as a no-op", () => {
    const previous = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    expect(captchaRequired()).toBe(false);
    expect(captchaRejected("")).toBe(false);
    if (previous) process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = previous;
  });

  it("defaults the shared coach cap to 300 and keeps the resting message", () => {
    expect(coachGlobalDailyCap(undefined)).toBe(COACH_GLOBAL_DAILY_CAP_DEFAULT);
    expect(coachGlobalDailyCap("450")).toBe(450);
    expect(COACH_RESTING_MESSAGE.toLowerCase()).toContain("coach is resting");
    expect(COACH_RESTING_MESSAGE.toLowerCase()).toContain("tomorrow");
  });

  it("keeps a per-account storage cap", () => {
    expect(storageUserLimitBytes(undefined)).toBe(50_000_000);
  });
});

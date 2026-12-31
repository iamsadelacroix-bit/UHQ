import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { apiRateLimit, resetRateLimits } from "../src/lib/rate-limit";
import { posthogConfigured } from "../src/lib/analytics";

describe("client secret guard", () => {
  it("ships a proprietary license and a private package", () => {
    const license = readFileSync(new URL("../LICENSE", import.meta.url), "utf8");
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { private?: boolean };
    expect(license).toContain("All rights reserved.");
    expect(license).toContain("Life HQ owner");
    expect(pkg.private).toBe(true);
  });

  it("leaves PostHog off when the public env vars are absent", () => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    expect(posthogConfigured()).toBe(false);
    if (key) process.env.NEXT_PUBLIC_POSTHOG_KEY = key;
    if (host) process.env.NEXT_PUBLIC_POSTHOG_HOST = host;
  });
});

describe("api rate limit", () => {
  it("blocks a burst of API calls from one address", () => {
    resetRateLimits();
    const request = new Request("http://127.0.0.1/api/data", { headers: { "x-forwarded-for": "203.0.113.9" } });
    let blocked = false;
    for (let i = 0; i < 2401; i += 1) {
      if (!apiRateLimit(request).ok) blocked = true;
    }
    expect(blocked).toBe(true);
  });
});

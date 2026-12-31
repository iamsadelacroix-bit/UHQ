import { describe, expect, it } from "vitest";
import { resolveMode, retryDelay, saveMessage } from "../src/lib/sync";

describe("opening Life HQ", () => {
  it("only uses sample data when the server says demo", () => {
    expect(resolveMode({ mode: "demo" }, null, false)).toBe("demo");
    expect(resolveMode({ mode: "production" }, "demo", false)).toBe("production");
    expect(resolveMode({ mode: "blocked" }, "production", true)).toBe("blocked");
  });

  it("falls back to the saved copy, never the sample, when a real account can't be reached", () => {
    expect(resolveMode(null, "production", true)).toBe("saved");
    expect(resolveMode(null, null, true)).toBe("saved");
    expect(resolveMode(null, "production", false)).toBe("unreachable");
    expect(resolveMode(null, null, false)).toBe("unreachable");
  });

  it("keeps a demo device in demo when it is offline", () => {
    expect(resolveMode(null, "demo", false)).toBe("demo");
  });
});

describe("retrying a save", () => {
  it("waits longer each time and tops out at a minute", () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(retryDelay)).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000]);
  });

  it("says plainly when something is not saved", () => {
    expect(saveMessage({ offline: false, pending: false, failed: false })).toBeNull();
    expect(saveMessage({ offline: false, pending: true, failed: false })).toBeNull();
    expect(saveMessage({ offline: true, pending: false, failed: false })).toContain("last saved");
    expect(saveMessage({ offline: true, pending: true, failed: false })).toContain("sync when you’re back online");
    expect(saveMessage({ offline: false, pending: true, failed: true })).toContain("haven’t reached your account");
  });
});

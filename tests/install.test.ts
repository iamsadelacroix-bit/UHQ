import { describe, expect, it } from "vitest";
import manifest from "../src/app/manifest";
import { installGuide, installInstructions, isStandalone } from "../src/lib/install";

describe("desktop install", () => {
  it("publishes a valid installable manifest", () => {
    const data = manifest();
    expect(data.name).toBe("Life HQ");
    expect(data.short_name).toBe("Life HQ");
    expect(data.id).toBe("/");
    expect(data.start_url).toBe("/today");
    expect(data.scope).toBe("/");
    expect(data.display).toBe("standalone");
    expect(data.display_override).toContain("window-controls-overlay");
    expect(data.theme_color).toBe("#2C616D");
    expect(data.background_color).toBe("#F4F3F0");
    const icons = data.icons ?? [];
    expect(icons.some((icon) => icon.sizes === "192x192" && icon.purpose === "any")).toBe(true);
    expect(icons.some((icon) => icon.sizes === "512x512" && icon.purpose === "any")).toBe(true);
    expect(icons.some((icon) => icon.sizes === "192x192" && icon.purpose === "maskable")).toBe(true);
    expect(icons.some((icon) => icon.sizes === "512x512" && icon.purpose === "maskable")).toBe(true);
    expect(icons.some((icon) => icon.src === "/icons/apple-touch-icon.png")).toBe(true);
  });

  it("detects a standalone window and the right install guide", () => {
    expect(isStandalone({ matchMedia: (query) => ({ matches: query.includes("standalone") }), navigator: {} })).toBe(true);
    expect(isStandalone({ matchMedia: () => ({ matches: false }), navigator: { standalone: true } })).toBe(true);
    expect(isStandalone({ matchMedia: () => ({ matches: false }), navigator: {} })).toBe(false);
    expect(installGuide("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", "iPhone")).toBe("ios");
    expect(installGuide("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", "MacIntel")).toBe("safari-mac");
    expect(installGuide("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Win32")).toBe("chromium");
    expect(installInstructions("safari-mac").join(" ")).toContain("Add to Dock");
    expect(installInstructions("ios").join(" ")).toContain("Add to Home Screen");
  });
});

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mealTypeForClock } from "../src/lib/meals";
import { renderWelcomeEmail, siteUrl, supportAddress } from "../src/lib/welcome-render";

const SUPABASE_VARS = new Set(["ConfirmationURL", "Token", "TokenHash", "SiteURL", "Email", "RedirectTo", "Data"]);

describe("welcome and confirmation emails", () => {
  it("keeps the confirmation email warm and branded", () => {
    const html = readFileSync(join(process.cwd(), "supabase/templates/confirm-signup.html"), "utf8");
    expect(html).toContain("LIFE HQ");
    expect(html).not.toContain("Atelier Tiffany");
    expect(html).toContain("Confirm my email");
    expect(html).toContain("prefers-color-scheme: dark");
    expect(html).toContain("your whole life in one gorgeous place");
    expect(html).toContain("{{ .ConfirmationURL }}");
  });

  it("fills every welcome placeholder, including a mailto support link", () => {
    const template = readFileSync(join(process.cwd(), "supabase/templates/welcome.html"), "utf8");
    expect(template).toContain("LIFE HQ");
    expect(template).not.toContain("Atelier Tiffany");
    const html = renderWelcomeEmail(template, {
      supportEmail: supportAddress({}),
      openUrl: `${siteUrl({})}/today`,
    });
    expect(html).not.toContain("{{");
    expect(html).toContain("mailto:support@uheadquarters.com");
    expect(html).toContain("support@uheadquarters.com");
    expect(html).toContain("https://uheadquarters.com/today");
    expect(html).toContain("Set up Today and your routines");
    expect(html).toContain("Add to Home Screen");
    expect(html).toContain("Add to Dock");
    expect(html).toContain("Open Life HQ");
    expect(html).toContain("prefers-color-scheme: dark");
  });

  it("uses SUPPORT_EMAIL and LIFEHQ_SITE_URL when they are set", () => {
    const template = readFileSync(join(process.cwd(), "supabase/templates/welcome.html"), "utf8");
    const html = renderWelcomeEmail(template, {
      supportEmail: supportAddress({ SUPPORT_EMAIL: "help@example.com" }),
      openUrl: `${siteUrl({ LIFEHQ_SITE_URL: "https://life.example.com/" })}/today`,
    });
    expect(html).not.toContain("{{");
    expect(html).toContain("mailto:help@example.com");
    expect(html).toContain("https://life.example.com/today");
  });

  it("leaves only Supabase placeholders in the auth templates", () => {
    const dir = join(process.cwd(), "supabase/templates");
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".html") && name !== "welcome.html")) {
      const html = readFileSync(join(dir, file), "utf8");
      const tokens = [...html.matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((match) => match[1].trim());
      expect(tokens.length, file).toBeGreaterThan(0);
      for (const token of tokens) {
        expect(token.startsWith("."), `${file} ${token}`).toBe(true);
        expect(SUPABASE_VARS.has(token.slice(1).trim()), `${file} ${token}`).toBe(true);
      }
    }
  });
});

describe("meal type by time of day", () => {
  it("defaults breakfast, lunch, snack, and dinner from the clock", () => {
    expect(mealTypeForClock("08:10")).toBe("breakfast");
    expect(mealTypeForClock("12:30")).toBe("lunch");
    expect(mealTypeForClock("15:40")).toBe("snack");
    expect(mealTypeForClock("18:05")).toBe("dinner");
    expect(mealTypeForClock("22:15")).toBe("snack");
  });
});

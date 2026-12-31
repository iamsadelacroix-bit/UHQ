const SUPPORT_FALLBACK = "support@uheadquarters.com";
const SITE_FALLBACK = "https://uheadquarters.com";

export function supportAddress(env: Record<string, string | undefined> = process.env): string {
  return env.SUPPORT_EMAIL?.trim() || SUPPORT_FALLBACK;
}

export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  return (env.LIFEHQ_SITE_URL || env.NEXT_PUBLIC_SITE_URL || SITE_FALLBACK).replace(/\/$/, "");
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderWelcomeEmail(template: string, options: { supportEmail?: string; openUrl?: string } = {}): string {
  const support = escapeHtml(options.supportEmail ?? supportAddress());
  const openUrl = escapeHtml(options.openUrl ?? `${siteUrl()}/today`);
  const html = template.replaceAll("{{SUPPORT_EMAIL}}", support).replaceAll("{{OPEN_URL}}", openUrl);
  if (html.includes("{{")) {
    throw new Error("Welcome email still has an unfilled placeholder.");
  }
  return html;
}

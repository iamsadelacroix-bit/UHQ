export const LEGAL_VERSION = "2026-12-31.2";
export const LEGAL_UPDATED = "December 31, 2026";

export function supportEmail(): string {
  return process.env.SUPPORT_EMAIL?.trim() || "";
}

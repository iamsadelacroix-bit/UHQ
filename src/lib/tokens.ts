import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function hashToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function newCode(prefix: string): string {
  return `${prefix}-${randomBytes(9).toString("base64url")}`;
}

export function hashesMatch(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

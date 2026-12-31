import { timingSafeEqual } from "node:crypto";

function firstKey(...values: Array<string | undefined>): string | null {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

function jsonDefault(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed.default ?? Object.values(parsed)[0] ?? null;
  } catch {
    return null;
  }
}

export function supabaseUrl(): string | null {
  return firstKey(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_URL);
}

export function supabasePublishableKey(): string | null {
  return firstKey(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY,
    jsonDefault(process.env.SUPABASE_PUBLISHABLE_KEYS) ?? undefined,
  );
}

export function supabaseSecretKey(): string | null {
  return firstKey(
    process.env.SUPABASE_SECRET_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    jsonDefault(process.env.SUPABASE_SECRET_KEYS) ?? undefined,
  );
}

export function supabasePublicConfigured(): boolean {
  return Boolean(supabaseUrl() && supabasePublishableKey());
}

export function ownerEmail(): string | null {
  const value = process.env.OWNER_EMAIL?.trim().toLowerCase();
  return value ? value : null;
}

export function ownerGoogleId(): string | null {
  const value = process.env.OWNER_GOOGLE_ID?.trim();
  return value ? value : null;
}

export function googleSignInEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GOOGLE_SIGNIN === "1";
}

export function productionReady(): { ok: boolean; reason?: string } {
  if (!supabasePublicConfigured()) return { ok: true };
  if (!ownerEmail()) {
    return { ok: false, reason: "OWNER_EMAIL is not set. Life HQ stays closed until the admin account is configured." };
  }
  return { ok: true };
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? (url.protocol.replace(":", "") || "http");
  return `${proto}://${host}`;
}

export function bearerMatches(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  const expected = `Bearer ${secret}`;
  const left = Buffer.from(header);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function isOwnerIdentity(email?: string | null, googleId?: string | null, provider?: string | null): boolean {
  const allowedEmail = ownerEmail();
  if (!allowedEmail) return false;
  if (!email || email.trim().toLowerCase() !== allowedEmail) return false;
  const allowedGoogle = ownerGoogleId();
  if (allowedGoogle && provider === "google" && googleId !== allowedGoogle) return false;
  return true;
}

export function googleConnectAllowed(email?: string | null): boolean {
  return isOwnerIdentity(email, null, "email");
}

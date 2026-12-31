export function turnstileSiteKey(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
}

export function captchaRequired(): boolean {
  return Boolean(turnstileSiteKey());
}

export function captchaTokenFrom(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const token = (body as { captchaToken?: unknown }).captchaToken;
  return typeof token === "string" ? token.trim() : "";
}

export function captchaRejected(token: string): boolean {
  return captchaRequired() && !token;
}

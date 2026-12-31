const hits = new Map<string, number[]>();

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function resetRateLimits() {
  hits.clear();
}

export function apiRateLimit(request: Request): { ok: true } | { ok: false; status: 429; error: string } {
  const path = new URL(request.url).pathname;
  const ip = clientIp(request);
  const windowMs = 10 * 60 * 1000;
  const auth = path.startsWith("/api/auth/");
  const cron = path.startsWith("/api/cron/");
  const limit = auth ? 200 : cron ? 60 : 2400;
  const bucket = auth ? "proxy-auth" : cron ? "proxy-cron" : "proxy-api";
  if (!rateLimit(`${bucket}:${ip}`, limit, windowMs)) {
    return { ok: false, status: 429, error: "Too many requests. Wait a few minutes and try again." };
  }
  return { ok: true };
}

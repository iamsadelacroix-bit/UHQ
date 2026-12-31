import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function ipv4Private(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0 || a === 255) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function ipv6Private(ip: string): boolean {
  const value = ip.toLowerCase();
  return value === "::1" || value === "::" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80") || value.startsWith("::ffff:");
}

export function isBlockedAddress(ip: string): boolean {
  if (isIP(ip) === 4) return ipv4Private(ip);
  if (isIP(ip) === 6) return ipv6Private(ip) || (ip.toLowerCase().startsWith("::ffff:") && ipv4Private(ip.slice(7)));
  return true;
}

export async function assertPublicHttps(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("That link is not valid.");
  }
  if (url.protocol !== "https:") throw new Error("Use a public https calendar link.");
  if (url.username || url.password) throw new Error("That link cannot be opened.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("That link cannot be opened.");
  if (isIP(host) && isBlockedAddress(host)) throw new Error("That link cannot be opened.");
  const records = await lookup(host, { all: true });
  if (!records.length || records.some((record) => isBlockedAddress(record.address))) {
    throw new Error("That link cannot be opened.");
  }
  return url;
}

export async function fetchPublicText(raw: string, maxBytes = 1_000_000): Promise<string> {
  let current = raw;
  for (let hop = 0; hop < 4; hop += 1) {
    const url = await assertPublicHttps(current);
    const response = await fetch(url, { redirect: "manual", cache: "no-store", headers: { "Cache-Control": "no-cache" }, signal: AbortSignal.timeout(15000) });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Could not read that calendar.");
      current = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) throw new Error("Could not read that calendar.");
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > maxBytes) throw new Error("That calendar is too large.");
    return buffer.toString("utf8");
  }
  throw new Error("That link redirected too many times.");
}

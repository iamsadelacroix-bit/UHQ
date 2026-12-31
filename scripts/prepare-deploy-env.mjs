import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import * as webpush from "web-push";

const out = process.env.LIFEHQ_ENV_FILE ?? ".env.deploy.local";
const existing = existsSync(out) ? readFileSync(out, "utf8") : "";
const current = Object.fromEntries(
  existing.split("\n").filter((line) => line.includes("=")).map((line) => {
    const index = line.indexOf("=");
    return [line.slice(0, index), line.slice(index + 1)];
  }),
);

function keepOrCreate(name, factory) {
  if (process.env[name]) return process.env[name];
  if (current[name]) return current[name];
  return factory();
}

const vapid = current.NEXT_PUBLIC_VAPID_PUBLIC_KEY && current.VAPID_PRIVATE_KEY
  ? { publicKey: current.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey: current.VAPID_PRIVATE_KEY }
  : webpush.generateVAPIDKeys();

const values = {
  NEXT_PUBLIC_SUPABASE_URL: keepOrCreate("NEXT_PUBLIC_SUPABASE_URL", () => ""),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: keepOrCreate("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: keepOrCreate("NEXT_PUBLIC_SUPABASE_ANON_KEY", () => ""),
  SUPABASE_SECRET_KEY: keepOrCreate("SUPABASE_SECRET_KEY", () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""),
  SUPABASE_SERVICE_ROLE_KEY: keepOrCreate("SUPABASE_SERVICE_ROLE_KEY", () => ""),
  OWNER_EMAIL: keepOrCreate("OWNER_EMAIL", () => ""),
  OWNER_PASSWORD: keepOrCreate("OWNER_PASSWORD", () => randomBytes(18).toString("base64url")),
  OWNER_GOOGLE_ID: keepOrCreate("OWNER_GOOGLE_ID", () => ""),
  TOKEN_ENCRYPTION_KEY: keepOrCreate("TOKEN_ENCRYPTION_KEY", () => randomBytes(32).toString("hex")),
  IMPORT_TOKEN: keepOrCreate("IMPORT_TOKEN", () => randomBytes(32).toString("hex")),
  CRON_SECRET: keepOrCreate("CRON_SECRET", () => randomBytes(32).toString("hex")),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: vapid.publicKey,
  VAPID_PRIVATE_KEY: vapid.privateKey,
  VAPID_SUBJECT: keepOrCreate("VAPID_SUBJECT", () => "mailto:owner@example.com"),
  GOOGLE_CLIENT_ID: keepOrCreate("GOOGLE_CLIENT_ID", () => ""),
  GOOGLE_CLIENT_SECRET: keepOrCreate("GOOGLE_CLIENT_SECRET", () => ""),
  GOOGLE_REDIRECT_URI: keepOrCreate("GOOGLE_REDIRECT_URI", () => ""),
  NEXT_PUBLIC_GOOGLE_SIGNIN: keepOrCreate("NEXT_PUBLIC_GOOGLE_SIGNIN", () => ""),
  SUPPORT_EMAIL: keepOrCreate("SUPPORT_EMAIL", () => ""),
};

const body = Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n") + "\n";
writeFileSync(out, body, { mode: 0o600 });
chmodSync(out, 0o600);
console.log(`Wrote ${Object.keys(values).length} variables to ${out}.`);
console.log("Secret values were not printed. Add them to Vercel from that file.");
console.log(Object.keys(values).join("\n"));

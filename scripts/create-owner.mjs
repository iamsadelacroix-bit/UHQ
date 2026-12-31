import { readFileSync } from "node:fs";

function loadEnv(path) {
  const text = readFileSync(path, "utf8");
  for (const line of text.split("\n")) {
    if (!line.includes("=")) continue;
    const index = line.indexOf("=");
    const key = line.slice(0, index);
    if (!process.env[key]) process.env[key] = line.slice(index + 1);
  }
}

loadEnv(process.env.LIFEHQ_ENV_FILE ?? ".env.deploy.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.OWNER_EMAIL;
const password = process.env.OWNER_PASSWORD;
if (!url || !secret || !email || !password) {
  console.error("Missing Supabase URL, secret key, OWNER_EMAIL, or OWNER_PASSWORD.");
  process.exit(1);
}

const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/admin/users`, {
  method: "POST",
  headers: {
    apikey: secret,
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ email, password, email_confirm: true }),
});

if (!response.ok) {
  console.error("Could not create the owner account. It may already exist.");
  process.exit(1);
}
const created = await response.json();
const userId = created.id ?? created.user?.id;
if (!userId) {
  console.error("Owner account was created, but the user id was missing.");
  process.exit(1);
}
const member = await fetch(`${url.replace(/\/$/, "")}/rest/v1/lifehq_members`, {
  method: "POST",
  headers: {
    apikey: secret,
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates",
  },
  body: JSON.stringify({ user_id: userId, email: email.trim().toLowerCase(), role: "admin", status: "active" }),
});
if (!member.ok) {
  console.error("Owner login exists, but the admin membership row could not be saved. Run migration 005 first.");
  process.exit(1);
}
console.log("Owner account is ready. The password was not printed.");

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const staticDir = join(root, ".next", "static");

const secretNames = [
  "SUPABASE_SECRET_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEYS",
  "ANTHROPIC_API_KEY",
  "PEXELS_API_KEY",
  "CRON_SECRET",
  "TOKEN_ENCRYPTION_KEY",
  "IMPORT_TOKEN",
  "VAPID_PRIVATE_KEY",
  "GOOGLE_CLIENT_SECRET",
  "OWNER_PASSWORD",
  "TURNSTILE_SECRET_KEY",
  "RESEND_API_KEY",
];

const secretValues = secretNames
  .map((name) => process.env[name]?.trim())
  .filter((value) => value && value.length >= 8);

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

let failed = false;
try {
  statSync(staticDir);
} catch {
  console.error("Build the app before checking the client bundle.");
  process.exit(1);
}

for (const file of walk(staticDir)) {
  if (file.endsWith(".map")) {
    console.error(`Browser source map found: ${file}`);
    failed = true;
  }
  if (!/\.(js|css|html|txt|json)$/.test(file)) continue;
  const text = readFileSync(file, "utf8");
  for (const name of secretNames) {
    if (text.includes(name)) {
      console.error(`Secret name ${name} found in ${file}`);
      failed = true;
    }
  }
  for (const value of secretValues) {
    if (text.includes(value)) {
      console.error(`A secret value was found in ${file}`);
      failed = true;
    }
  }
}

if (failed) process.exit(1);
console.log("Client bundle has no server secrets and no browser source maps.");

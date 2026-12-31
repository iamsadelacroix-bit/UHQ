import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const env = {
  ...process.env,
  LIFEHQ_PROD: "1",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "lifehq-anon-key",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "lifehq-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "lifehq-service-key",
  SUPABASE_SECRET_KEY: "lifehq-service-key",
  OWNER_EMAIL: "owner@example.com",
  OWNER_PASSWORD: "owner-pass-123",
  STRANGER_EMAIL: "other@example.com",
  STRANGER_PASSWORD: "other-pass-123",
  IMPORT_TOKEN: "import-token-test",
  CRON_SECRET: "cron-secret-test",
  TOKEN_ENCRYPTION_KEY: "local-test-encryption-key",
  LIFEHQ_TEST_OTP: "123456",
};

function run(command, args, extra = {}) {
  return spawn(command, args, {
    stdio: "inherit",
    env: { ...env, ...extra },
    cwd: new URL("..", import.meta.url).pathname,
    detached: true,
  });
}

function stop(child) {
  if (!child.pid) return;
  try { process.kill(-child.pid, "SIGTERM"); } catch { child.kill("SIGTERM"); }
}

async function waitFor(url) {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status === 404 || response.status === 307) return;
    } catch {
      // still starting
    }
    await delay(500);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const shim = run("node", ["scripts/local-supabase.mjs"]);
await waitFor("http://127.0.0.1:54321/health");
const build = run("npx", ["next", "build"]);
const buildCode = await new Promise((resolve) => build.on("exit", resolve));
if (buildCode !== 0) {
  stop(shim);
  process.exit(buildCode ?? 1);
}
const app = run("npx", ["next", "start", "--hostname", "127.0.0.1", "--port", "3010"]);
await waitFor("http://127.0.0.1:3010/sign-in");

const test = run("npx", ["playwright", "test", "tests/e2e/production.spec.ts"], {
  LIFEHQ_URL: "http://127.0.0.1:3010",
});

const code = await new Promise((resolve) => test.on("exit", resolve));
let safety = 1;
if (code === 0) {
  const schema = run("node", ["scripts/check-schema.mjs"]);
  const schemaCode = await new Promise((resolve) => schema.on("exit", resolve));
  const check = run("node", ["scripts/check-data-safety.mjs"], { LIFEHQ_URL: "http://127.0.0.1:3010" });
  const checkCode = await new Promise((resolve) => check.on("exit", resolve));
  safety = schemaCode === 0 && checkCode === 0 ? 0 : 1;
}
stop(app);
stop(shim);
process.exit(code === 0 ? safety : (code ?? 1));

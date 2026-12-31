import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60000,
  use: {
    baseURL: process.env.LIFEHQ_URL ?? "http://127.0.0.1:3000",
    channel: "chrome",
    trace: "off",
  },
  webServer: process.env.LIFEHQ_PROD ? undefined : {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
    url: "http://127.0.0.1:3000/sign-in",
    reuseExistingServer: true,
    timeout: 120000,
  },
});

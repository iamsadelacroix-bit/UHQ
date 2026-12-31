import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const file = process.env.LIFEHQ_ENV_FILE ?? ".env.deploy.local";
const lines = readFileSync(file, "utf8").split("\n").filter((line) => line.includes("="));
for (const line of lines) {
  const index = line.indexOf("=");
  const name = line.slice(0, index);
  const value = line.slice(index + 1);
  if (!value) continue;
  const result = spawnSync("npx", ["vercel", "env", "add", name, "production"], {
    input: `${value}\n`,
    stdio: ["pipe", "ignore", "ignore"],
  });
  if (result.status !== 0) {
    console.error(`Could not add ${name}.`);
    process.exit(1);
  }
  console.log(`Added ${name}.`);
}

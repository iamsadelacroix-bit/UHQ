import { beforeEach, expect, test, vi } from "vitest";

const saved: string[] = [];
let broken: string[] = [];

vi.mock("server-only", () => ({}));
vi.mock("../src/lib/persist", async () => {
  const { emptyData } = await import("../src/lib/empty");
  return { loadLifeData: async () => emptyData() };
});
vi.mock("../src/lib/supabase/server", () => ({
  createServiceSupabase: () => ({
    from: (table: string) => table === "lifehq_members"
      ? { select: () => ({ eq: async () => ({ data: [{ user_id: "a" }, { user_id: "b" }, { user_id: "c" }], error: null }) }) }
      : { upsert: async (row: { user_id: string }) => {
          if (broken.includes(row.user_id)) return { error: { message: "gone" } };
          saved.push(row.user_id);
          return { error: null };
        } },
  }),
}));

const { runBriefingCron } = await import("../src/lib/cron");
const run = () => runBriefingCron("morning", new Request("http://x", { headers: { authorization: "Bearer secret" } }));

beforeEach(() => {
  saved.length = 0;
  vi.stubEnv("CRON_SECRET", "secret");
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
});

test("one person's failure does not stop everyone else's briefing", async () => {
  broken = ["a"];
  const response = await run();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true, members: 3, failed: 1 });
  expect(saved).toEqual(["b", "c"]);
});

test("the job reports failure when nobody could be briefed", async () => {
  broken = ["a", "b", "c"];
  expect((await run()).status).toBe(500);
});

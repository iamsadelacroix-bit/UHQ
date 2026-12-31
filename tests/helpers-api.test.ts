import { beforeEach, expect, test, vi } from "vitest";
import { emptyData } from "../src/lib/empty";

const life = emptyData();
let signedIn = true;
let used = 0;
const outside = vi.fn();

vi.mock("../src/lib/persist", () => ({ loadLifeData: async () => life }));
vi.mock("../src/lib/owner", () => ({ requireMember: async () => signedIn ? { ok: true, user: { id: "a" }, supabase: {} } : { ok: false, status: 401, error: "Sign in required." } }));
vi.mock("../src/lib/supabase/server", () => ({
  createServiceSupabase: () => ({
    from: () => ({
      select: () => ({ eq: () => { const rows = { data: [{ count: used }] }; return Object.assign(Promise.resolve(rows), { eq: () => ({ maybeSingle: async () => ({ data: { count: used } }) }) }); } }),
      upsert: async () => { used += 1; return { error: null }; },
    }),
  }),
}));

const photo = await import("../src/app/api/photo/route");
const vision = await import("../src/app/api/vision/route");
const images = await import("../src/app/api/images/route");

const post = (body: unknown) => new Request("http://x/api", { method: "POST", body: JSON.stringify(body) });
const answer = (input: unknown) => outside.mockResolvedValueOnce(Response.json({ stop_reason: "tool_use", content: [{ type: "tool_use", input }] }));
const JPEG = "data:image/jpeg;base64,AAAA";

beforeEach(() => {
  signedIn = true;
  used = 0;
  outside.mockReset();
  vi.stubGlobal("fetch", outside);
  vi.stubEnv("ANTHROPIC_API_KEY", "k");
  vi.stubEnv("PEXELS_API_KEY", "p");
  life.settings.prefs.coach.photoConsent = true;
  life.settings.prefs.coach.visionConsent = true;
});

test("nothing is sent without sign-in or permission", async () => {
  life.settings.prefs.coach.photoConsent = false;
  expect((await photo.POST(post({ kind: "meal", image: JPEG }))).status).toBe(403);
  life.settings.prefs.coach.visionConsent = undefined;
  expect((await vision.POST(post({ answers: { words: "calm" } }))).status).toBe(403);
  signedIn = false;
  expect((await photo.POST(post({ kind: "meal", image: JPEG }))).status).toBe(401);
  expect((await images.GET(new Request("http://x/api/images?q=beach"))).status).toBe(401);
  expect(outside).not.toHaveBeenCalled();
});

test("a receipt becomes one spend, never dated in the future", async () => {
  answer({ readable: true, title: "Trader Joe's", amount: 18.4, date: "2199-01-01", category: "Nope" });
  const response = await photo.POST(post({ kind: "receipt", image: JPEG }));
  const { item } = await response.json();
  expect(item).toMatchObject({ kind: "expense", title: "Trader Joe's", amount: 18.4 });
  expect(item.date < "2100").toBe(true);
  expect(item.category).toBeUndefined();
  expect(JSON.parse(outside.mock.calls[0][1].body).messages[0].content[0].source).toEqual({ type: "base64", media_type: "image/jpeg", data: "AAAA" });
});

test("an unreadable receipt, a wrong file and a used-up day all say so", async () => {
  answer({ readable: true, title: "Store", amount: null });
  expect((await photo.POST(post({ kind: "receipt", image: JPEG }))).status).toBe(422);
  answer({ readable: false, title: "" });
  expect((await photo.POST(post({ kind: "meal", image: JPEG }))).status).toBe(422);
  expect((await photo.POST(post({ kind: "meal", image: "data:text/html;base64,AAAA" }))).status).toBe(400);
  used = 15;
  expect((await photo.POST(post({ kind: "meal", image: JPEG }))).status).toBe(429);
  expect(outside).toHaveBeenCalledTimes(2);
});

test("vision answers come back as statements", async () => {
  answer({ statements: ["One.", "Two.", "Three."] });
  const response = await vision.POST(post({ year: 2027, answers: { words: "calm, strong" } }));
  expect(await response.json()).toEqual({ statements: ["One.", "Two.", "Three."] });
  expect((await vision.POST(post({ answers: {} }))).status).toBe(400);
});

test("picture search passes on only Pexels pictures", async () => {
  const src = { medium: "https://images.pexels.com/m.jpg", large: "https://images.pexels.com/l.jpg" };
  outside.mockResolvedValueOnce(Response.json({ photos: [{ id: 1, alt: "Beach", photographer: "Ann", url: "https://www.pexels.com/photo/1", src }, { id: 2, src: { medium: "https://evil.example/m.jpg", large: src.large } }] }));
  const found = await (await images.GET(new Request("http://x/api/images?q=beach"))).json();
  expect(found.photos).toHaveLength(1);
  for (const bad of ["https://evil.example/a.jpg", "https://images.pexels.com@evil.example/a.jpg", "http://169.254.169.254/"]) {
    expect((await images.GET(new Request(`http://x/api/images?${new URLSearchParams({ src: bad })}`))).status).toBe(400);
  }
  outside.mockResolvedValueOnce(new Response("<p>hi", { headers: { "content-type": "text/html" } }));
  expect((await images.GET(new Request(`http://x/api/images?${new URLSearchParams({ src: src.large })}`))).status).toBe(502);
  expect(outside).toHaveBeenCalledTimes(2);
});

test("without keys the app is told, and nothing breaks", async () => {
  vi.stubEnv("PEXELS_API_KEY", "");
  expect(await (await images.GET(new Request("http://x/api/images"))).json()).toEqual({ ready: false });
  expect((await images.GET(new Request("http://x/api/images?q=sea"))).status).toBe(409);
});

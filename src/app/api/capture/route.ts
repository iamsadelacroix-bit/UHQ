import "server-only";
import { NextResponse } from "next/server";
import { cleanCaptureItems, CAPTURE_KINDS } from "@/lib/capture";
import { COACH_RESTING_MESSAGE, COACH_USER_DAILY_LIMIT, coachGlobalDailyCap } from "@/lib/coach-limits";
import { coachSafetyReply } from "@/lib/coach-safety";
import { decryptSecret } from "@/lib/crypto";
import { formatWeekday, resolveTimeZone, todayISO } from "@/lib/dates";
import { requireMember } from "@/lib/owner";
import { loadLifeData } from "@/lib/persist";
import { createServiceSupabase } from "@/lib/supabase/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

type Service = NonNullable<ReturnType<typeof createServiceSupabase>>;

async function aiKey(service: Service, userId: string): Promise<string> {
  const shared = process.env.ANTHROPIC_API_KEY?.trim();
  if (shared) return shared;
  const secret = await service.from("connection_secrets").select("encrypted_payload").eq("user_id", userId).eq("provider", "coach_anthropic").maybeSingle();
  if (!secret.data?.encrypted_payload) return "";
  try { return decryptSecret(String(secret.data.encrypted_payload)); } catch { return ""; }
}

/** Says whether AI sorting is set up. Without it, notes are sorted on the phone. */
export async function GET() {
  const member = await requireMember();
  if (!member.ok) return fail(member.error, member.status);
  const service = createServiceSupabase();
  return NextResponse.json({ ai: service ? Boolean(await aiKey(service, member.user.id)) : false });
}

export async function POST(request: Request) {
  const member = await requireMember();
  if (!member.ok) return fail(member.error, member.status);
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 1000) : "";
  if (!text) return fail("Say or type something first.", 400);
  const safety = coachSafetyReply(text);
  if (safety) return fail(safety, 422);

  const service = createServiceSupabase();
  if (!service) return fail("Smart add is unavailable.", 503);
  const life = await loadLifeData(member.supabase, member.user.id);
  if (!life.settings.prefs.coach.captureConsent) return fail("Agree to AI sorting first.", 403);
  const zone = resolveTimeZone(life.settings.prefs?.timezone);
  const today = todayISO(new Date(), zone);

  // Smart add shares the coach's daily limits, so it cannot raise the AI bill past them.
  const usage = await service.from("coach_usage").select("count").eq("user_id", member.user.id).eq("day", today).maybeSingle();
  const used = Number(usage.data?.count ?? 0);
  if (used >= COACH_USER_DAILY_LIMIT) return fail("Today’s AI limit is used up. Try again tomorrow.", 429);
  const shared = await service.from("coach_usage").select("count").eq("day", todayISO());
  const sharedUsed = (shared.data ?? []).reduce((sum, row) => sum + Number(row.count ?? 0), 0);
  if (sharedUsed >= coachGlobalDailyCap()) return fail(COACH_RESTING_MESSAGE, 429);

  const key = await aiKey(service, member.user.id);
  if (!key) return fail("Smart add is not set up yet. Use the other Quick add buttons.", 409);

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      max_tokens: 1500,
      thinking: { type: "disabled" },
      system: `Turn the person's note into separate entries for their planner. Today is ${formatWeekday(today)}, ${today}. Resolve words like "tomorrow" or "Friday" to YYYY-MM-DD. Times are 24-hour HH:MM, or null if none was said. Use "expense" only for money already spent, with its amount. A bill or payment still to be made is a "task". Use "water" with amount as the number of glasses. Use "note" for thoughts that fit nothing else. Do not invent anything that was not said.`,
      tools: [{
        name: "save_entries",
        description: "Record the entries found in the note.",
        input_schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  kind: { type: "string", enum: CAPTURE_KINDS },
                  title: { type: "string" },
                  date: { type: "string" },
                  time: { type: ["string", "null"] },
                  amount: { type: ["number", "null"] },
                  category: { type: "string", enum: [...new Set([...life.categories, "Other"])], description: "For an expense." },
                  meal: { type: "string", enum: ["breakfast", "lunch", "dinner", "snack"], description: "For a meal." },
                },
                required: ["kind", "title", "date"],
              },
            },
          },
          required: ["items"],
        },
      }],
      tool_choice: { type: "tool", name: "save_entries" },
      messages: [{ role: "user", content: text }],
    }),
  });
  if (!response.ok) return fail("Smart add could not read that just now.", 502);
  const payload = await response.json() as { content?: { type: string; input?: { items?: unknown } }[] };
  const items = cleanCaptureItems(payload.content?.find((block) => block.type === "tool_use")?.input?.items, today, life.categories);
  await service.from("coach_usage").upsert({ user_id: member.user.id, day: today, count: used + 1 }, { onConflict: "user_id,day" });
  return NextResponse.json({ items });
}

import "server-only";
import { resolveTimeZone, todayISO } from "@/lib/dates";
import { coachContext } from "@/lib/life";
import { loadLifeData } from "@/lib/persist";
import { createServiceSupabase } from "@/lib/supabase/server";
import { decryptSecret } from "@/lib/crypto";
import { coachSafetyReply, filterCoachReply } from "@/lib/coach-safety";
import { COACH_RESTING_MESSAGE, COACH_USER_DAILY_LIMIT, coachGlobalDailyCap } from "@/lib/coach-limits";
import type { SupabaseClient, User } from "@supabase/supabase-js";

const DAILY_LIMIT = COACH_USER_DAILY_LIMIT;

export async function askCoach(supabase: SupabaseClient, user: User, message: string) {
  const safety = coachSafetyReply(message);
  if (safety) return { status: 200, body: { reply: safety, remaining: null, filtered: true } };
  const service = createServiceSupabase();
  if (!service) return { status: 503, body: { error: "Coach is unavailable." } };
  const life = await loadLifeData(supabase, user.id);
  const day = todayISO(new Date(), resolveTimeZone(life.settings.prefs?.timezone));
  const sharedDay = todayISO();
  const usage = await service.from("coach_usage").select("count").eq("user_id", user.id).eq("day", day).maybeSingle();
  const used = Number(usage.data?.count ?? 0);
  if (used >= DAILY_LIMIT) {
    return { status: 429, body: { error: "Today’s coach limit is used up. Try again tomorrow." } };
  }
  const shared = await service.from("coach_usage").select("count").eq("day", sharedDay);
  const sharedUsed = (shared.data ?? []).reduce((sum, row) => sum + Number(row.count ?? 0), 0);
  if (sharedUsed >= coachGlobalDailyCap()) {
    return { status: 429, body: { error: COACH_RESTING_MESSAGE } };
  }

  let key = process.env.ANTHROPIC_API_KEY?.trim() || "";
  if (!key) {
    const secret = await service.from("connection_secrets").select("encrypted_payload").eq("user_id", user.id).eq("provider", "coach_anthropic").maybeSingle();
    if (secret.data?.encrypted_payload) {
      try { key = decryptSecret(String(secret.data.encrypted_payload)); } catch { key = ""; }
    }
  }
  if (!key) return { status: 409, body: { error: "Add a Claude API key in Coach, or use the guided prompts." } };

  const context = coachContext(life, day);
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      max_tokens: 500,
      thinking: { type: "disabled" },
      system: "You are an AI life coach inside Life HQ, not a person. Help with advice, life admin, and talking things through. Do not diagnose medical conditions or tell someone to start or stop treatment. Do not give medical, financial, or legal advice. Do not claim you changed their schedule, money, or tasks. If an action would help, suggest it and say they must confirm it in the app. If the person mentions suicide or self-harm, tell them to call or text 988 in the US or contact local emergency services, and do not discuss methods. Refuse sexual content involving minors, weapons instructions, and other illegal harm. Use only the context provided.",
      messages: [{ role: "user", content: `${context}\n\nMessage:\n${message}` }],
    }),
  });
  if (!response.ok) return { status: 502, body: { error: "The coach could not answer just now." } };
  const payload = await response.json() as { content?: { type: string; text?: string }[] };
  const text = (payload.content ?? []).filter((block) => block.type === "text").map((block) => block.text ?? "").join("").trim();
  const reply = filterCoachReply(text || "I could not form a reply.");
  await service.from("coach_usage").upsert({ user_id: user.id, day, count: used + 1 }, { onConflict: "user_id,day" });
  return { status: 200, body: { reply, remaining: DAILY_LIMIT - used - 1 } };
}

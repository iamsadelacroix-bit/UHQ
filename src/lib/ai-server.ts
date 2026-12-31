import "server-only";
import { COACH_RESTING_MESSAGE, COACH_USER_DAILY_LIMIT, coachGlobalDailyCap } from "./coach-limits";
import { decryptSecret } from "./crypto";
import { resolveTimeZone, todayISO } from "./dates";
import { requireMember } from "./owner";
import { loadLifeData } from "./persist";
import { createServiceSupabase } from "./supabase/server";
import type { LifeData } from "./types";

type Service = NonNullable<ReturnType<typeof createServiceSupabase>>;
type Refusal = { ok: false; error: string; status: number };
const refuse = (error: string, status: number): Refusal => ({ ok: false, error, status });

async function aiKey(service: Service, userId: string): Promise<string> {
  const shared = process.env.ANTHROPIC_API_KEY?.trim();
  if (shared) return shared;
  const secret = await service.from("connection_secrets").select("encrypted_payload").eq("user_id", userId).eq("provider", "coach_anthropic").maybeSingle();
  if (!secret.data?.encrypted_payload) return "";
  try { return decryptSecret(String(secret.data.encrypted_payload)); } catch { return ""; }
}

/** Whether this person can use AI helpers at all. */
export async function aiReady(): Promise<{ ok: true; ai: boolean } | Refusal> {
  const member = await requireMember();
  if (!member.ok) return refuse(member.error, member.status);
  const service = createServiceSupabase();
  return { ok: true, ai: service ? Boolean(await aiKey(service, member.user.id)) : false };
}

export interface AiSession {
  ok: true;
  life: LifeData;
  today: string;
  /** Runs one request that must answer through the given tool. Returns the tool's input, or null when it could not. */
  ask: (request: { system: string; content: unknown; maxTokens: number; tool: { name: string; description: string; input_schema: object } }) => Promise<Record<string, unknown> | null>;
}

/** Checks sign-in, permission, daily limits and the key. AI helpers share the coach's limits, so they cannot raise the bill past them. */
export async function openAi(agreed: (life: LifeData) => boolean): Promise<AiSession | Refusal> {
  const member = await requireMember();
  if (!member.ok) return refuse(member.error, member.status);
  const service = createServiceSupabase();
  if (!service) return refuse("AI help is unavailable.", 503);
  const life = await loadLifeData(member.supabase, member.user.id);
  if (!agreed(life)) return refuse("Agree to AI help first.", 403);
  const today = todayISO(new Date(), resolveTimeZone(life.settings.prefs?.timezone));

  const usage = await service.from("coach_usage").select("count").eq("user_id", member.user.id).eq("day", today).maybeSingle();
  const used = Number(usage.data?.count ?? 0);
  if (used >= COACH_USER_DAILY_LIMIT) return refuse("Today’s AI limit is used up. Try again tomorrow.", 429);
  const shared = await service.from("coach_usage").select("count").eq("day", todayISO());
  const sharedUsed = (shared.data ?? []).reduce((sum, row) => sum + Number(row.count ?? 0), 0);
  if (sharedUsed >= coachGlobalDailyCap()) return refuse(COACH_RESTING_MESSAGE, 429);

  const key = await aiKey(service, member.user.id);
  if (!key) return refuse("AI help is not set up yet.", 409);

  return {
    ok: true,
    life,
    today,
    ask: async ({ system, content, maxTokens, tool }) => {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-haiku-5-5",
          max_tokens: maxTokens,
          thinking: { type: "disabled" },
          system,
          tools: [tool],
          tool_choice: { type: "tool", name: tool.name },
          messages: [{ role: "user", content }],
        }),
      }).catch(() => null);
      if (!response?.ok) return null;
      const payload = await response.json() as { stop_reason?: string; content?: { type: string; input?: Record<string, unknown> }[] };
      await service.from("coach_usage").upsert({ user_id: member.user.id, day: today, count: used + 1 }, { onConflict: "user_id,day" });
      if (payload.stop_reason !== "tool_use") return null;
      return payload.content?.find((block) => block.type === "tool_use")?.input ?? null;
    },
  };
}

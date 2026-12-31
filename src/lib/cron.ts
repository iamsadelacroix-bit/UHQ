import "server-only";
import * as webpush from "web-push";
import { generateBriefing } from "./briefings";
import { bearerMatches } from "./config";
import { nowTime, resolveTimeZone, todayISO, weekdayInZone } from "./dates";
import { loadLifeData } from "./persist";
import { createServiceSupabase } from "./supabase/server";
import type { BriefingType } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function runBriefingCron(type: BriefingType, request: Request) {
  if (!bearerMatches(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const supabase = createServiceSupabase();
  if (!supabase) return new Response("Not configured", { status: 503 });
  const members = await supabase.from("lifehq_members").select("user_id").eq("status", "active");
  if (members.error) return new Response("Could not load members", { status: 500 });

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (publicKey && privateKey) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:owner@example.com", publicKey, privateKey);
  }

  const people = members.data ?? [];
  let failed = 0;
  for (const member of people) {
    try {
      await briefMember(supabase, String(member.user_id), type, Boolean(publicKey && privateKey));
    } catch {
      // One person's trouble should not stop everyone else's briefing.
      failed += 1;
    }
  }
  if (people.length && failed === people.length) return new Response("Could not save briefings", { status: 500 });
  return Response.json({ ok: true, members: people.length, failed });
}

async function briefMember(supabase: SupabaseClient, userId: string, type: BriefingType, canPush: boolean) {
  const data = await loadLifeData(supabase, userId);
  const zone = resolveTimeZone(data.settings.prefs?.timezone);
  const today = todayISO(new Date(), zone);
  if (type === "sunday" && weekdayInZone(new Date(), zone) !== 0) return;
  const text = generateBriefing(data, type, today, nowTime(new Date(), zone));
  const existing = data.briefings.find((item) => item.date === today && item.type === type);
  const row = existing
    ? { ...existing, generated_text: text, updated_at: new Date().toISOString(), user_id: userId }
    : { id: crypto.randomUUID(), type, date: today, generated_text: text, read_at: null, updated_at: new Date().toISOString(), user_id: userId };
  const saved = await supabase.from("briefings").upsert(row, { onConflict: "user_id,id" });
  if (saved.error) throw new Error("Could not save briefing");
  if (canPush) {
    const subs = await supabase.from("push_subscriptions").select("*").eq("user_id", userId);
    const payload = JSON.stringify({ title: "Life HQ", body: "Your briefing is ready." });
    for (const sub of subs.data ?? []) {
      try {
        await webpush.sendNotification(sub.subscription, payload);
      } catch (error) {
        // The phone turned notifications off or removed the app, so stop trying it.
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await supabase.from("push_subscriptions").delete().eq("user_id", userId).eq("id", sub.id);
      }
    }
  }
}

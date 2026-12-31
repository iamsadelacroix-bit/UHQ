import "server-only";
import { emptyData } from "./empty";
import { ARRAY_TABLES, PAGE_SIZE, type ArrayTable } from "./tables";
import type { DataPatch } from "./diff";
import type { LifeData } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

const CHILD_TABLES: ArrayTable[] = ["milestones", "savings_entries", "debt_payments", "edit_history", "routine_checks", "routine_items", "vision_items"];
const PARENT_TABLES: ArrayTable[] = ["goals", "savings_goals", "debts", "accounts", "routines", "vision_boards"];

const DELETE_ORDER: ArrayTable[] = [
  ...CHILD_TABLES,
  ...ARRAY_TABLES.filter((table) => !CHILD_TABLES.includes(table)),
];

const UPSERT_ORDER: ArrayTable[] = [
  ...PARENT_TABLES,
  ...ARRAY_TABLES.filter((table) => !PARENT_TABLES.includes(table)),
];

export async function selectAll(supabase: SupabaseClient, table: string, userId: string) {
  const rows: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  for (let from = 0; from < 100_000; from += PAGE_SIZE) {
    const result = await supabase.from(table).select("*").eq("user_id", userId).order("id", { ascending: true }).range(from, from + PAGE_SIZE - 1);
    if (result.error) throw result.error;
    const page = (result.data ?? []) as Record<string, unknown>[];
    if (page.length > PAGE_SIZE) throw new Error("The database returned more rows than requested.");
    for (const row of page) {
      const id = String(row.id ?? "");
      if (!id || seen.has(id)) throw new Error("The database repeated a row while loading.");
      seen.add(id);
      rows.push(row);
    }
    if (page.length < PAGE_SIZE) return rows;
  }
  throw new Error("Life HQ stopped loading because a table was too large.");
}

function strip(row: Record<string, unknown>) {
  const copy = { ...row };
  delete copy.user_id;
  return copy;
}

export async function loadLifeData(supabase: SupabaseClient, userId: string): Promise<LifeData> {
  const data = emptyData();
  const settings = await supabase.from("settings").select("*").eq("user_id", userId).maybeSingle();
  if (settings.error) throw settings.error;
  if (settings.data) {
    const { user_id: _userId, categories, alert_rules, prefs, ...rest } = settings.data as Record<string, unknown>;
    void _userId;
    data.settings = { ...data.settings, ...(rest as object) } as LifeData["settings"];
    if (prefs && typeof prefs === "object") data.settings.prefs = prefs as LifeData["settings"]["prefs"];
    if (Array.isArray(categories)) data.categories = categories as string[];
    if (alert_rules && typeof alert_rules === "object") data.alert_rules = { ...data.alert_rules, ...(alert_rules as object) };
  }
  for (const table of ARRAY_TABLES) {
    const rows = await selectAll(supabase, table, userId);
    (data as unknown as Record<string, unknown>)[table] = rows.map(strip);
  }
  return data;
}

function cleanRow(table: ArrayTable, row: Record<string, unknown>, userId: string) {
  const copy: Record<string, unknown> = { ...row, user_id: userId };
  if (table === "documents") delete copy.data_url;
  return copy;
}

/** Two devices can each add the same linked event. The newest copy wins, so neither one gets stuck saving. */
async function clearTwins(supabase: SupabaseClient, userId: string, rows: Record<string, unknown>[]) {
  const mine = new Map(rows.filter((row) => row.external_id).map((row) => [String(row.external_id), String(row.id)]));
  if (!mine.size) return;
  const saved = await selectAll(supabase, "calendar_events", userId);
  const twins = saved.filter((row) => row.external_id && mine.has(String(row.external_id)) && mine.get(String(row.external_id)) !== String(row.id)).map((row) => String(row.id));
  for (let i = 0; i < twins.length; i += 100) {
    const removed = await supabase.from("calendar_events").delete().eq("user_id", userId).in("id", twins.slice(i, i + 100));
    if (removed.error) throw removed.error;
  }
}

export async function applyPatch(supabase: SupabaseClient, userId: string, patch: DataPatch) {
  if (patch.settings || patch.categories || patch.alert_rules) {
    const current = await supabase.from("settings").select("*").eq("user_id", userId).maybeSingle();
    if (current.error) throw current.error;
    const settingsRow = {
      ...(current.data ?? {}),
      ...(patch.settings ?? {}),
      id: "settings",
      user_id: userId,
      categories: patch.categories ?? current.data?.categories ?? [],
      alert_rules: patch.alert_rules ?? current.data?.alert_rules ?? {},
      prefs: patch.settings?.prefs ?? current.data?.prefs ?? {},
    };
    const saved = await supabase.from("settings").upsert(settingsRow, { onConflict: "user_id,id" });
    if (saved.error) throw saved.error;
  }

  for (const table of DELETE_ORDER) {
    const ids = patch.deletes[table] ?? [];
    if (!ids.length) continue;
    // The ids travel in the address, which has a length limit.
    for (let i = 0; i < ids.length; i += 100) {
      const deleted = await supabase.from(table).delete().eq("user_id", userId).in("id", ids.slice(i, i + 100));
      if (deleted.error) throw deleted.error;
    }
  }

  for (const table of UPSERT_ORDER) {
    const rows = (patch.upserts[table] ?? []).map((row) => cleanRow(table, row, userId));
    if (!rows.length) continue;
    if (table === "calendar_events") await clearTwins(supabase, userId, rows);
    for (let i = 0; i < rows.length; i += PAGE_SIZE) {
      const chunk = rows.slice(i, i + PAGE_SIZE);
      const upserted = await supabase.from(table).upsert(chunk, { onConflict: "user_id,id" });
      if (upserted.error) throw upserted.error;
    }
  }
}

export async function clearLifeData(supabase: SupabaseClient, userId: string) {
  for (const table of DELETE_ORDER) {
    const result = await supabase.from(table).delete().eq("user_id", userId);
    if (result.error) throw result.error;
  }
  const settings = await supabase.from("settings").delete().eq("user_id", userId);
  if (settings.error) throw settings.error;
}

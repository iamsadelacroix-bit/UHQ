import { ARRAY_TABLES, type ArrayTable } from "./tables";
import type { LifeData } from "./types";

export interface DataPatch {
  settings?: LifeData["settings"];
  categories?: string[];
  alert_rules?: LifeData["alert_rules"];
  upserts: Partial<Record<ArrayTable, Record<string, unknown>[]>>;
  deletes: Partial<Record<ArrayTable, string[]>>;
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function diffLifeData(before: LifeData, after: LifeData): DataPatch {
  const patch: DataPatch = { upserts: {}, deletes: {} };
  if (!same(before.settings, after.settings)) patch.settings = after.settings;
  if (!same(before.categories, after.categories)) patch.categories = after.categories;
  if (!same(before.alert_rules, after.alert_rules)) patch.alert_rules = after.alert_rules;

  for (const table of ARRAY_TABLES) {
    const prev = ((before as unknown as Record<string, { id: string }[]>)[table] ?? []);
    const next = ((after as unknown as Record<string, { id: string }[]>)[table] ?? []);
    const prevMap = new Map(prev.map((row) => [row.id, row]));
    const nextIds = new Set(next.map((row) => row.id));
    const upserts = next.filter((row) => !same(prevMap.get(row.id), row)) as unknown as Record<string, unknown>[];
    const deletes = prev.filter((row) => !nextIds.has(row.id)).map((row) => row.id);
    if (upserts.length) patch.upserts[table] = upserts;
    if (deletes.length) patch.deletes[table] = deletes;
  }
  return patch;
}

export function patchIsEmpty(patch: DataPatch): boolean {
  return !patch.settings && !patch.categories && !patch.alert_rules
    && Object.keys(patch.upserts).length === 0
    && Object.keys(patch.deletes).length === 0;
}

export function applyDataPatch(data: LifeData, patch: DataPatch): LifeData {
  const next = JSON.parse(JSON.stringify(data)) as LifeData;
  if (patch.settings) next.settings = patch.settings;
  if (patch.categories) next.categories = patch.categories;
  if (patch.alert_rules) next.alert_rules = patch.alert_rules;
  for (const table of ARRAY_TABLES) {
    const deleted = new Set(patch.deletes[table] ?? []);
    const rows = (((next as unknown as Record<string, { id: string }[]>)[table] ?? [])).filter((row) => !deleted.has(row.id));
    const map = new Map(rows.map((row) => [row.id, row]));
    for (const row of patch.upserts[table] ?? []) map.set(String(row.id), row as { id: string });
    (next as unknown as Record<string, unknown>)[table] = [...map.values()];
  }
  return next;
}

export function mergePatches(base: DataPatch, next: DataPatch): DataPatch {
  const merged: DataPatch = {
    settings: next.settings ?? base.settings,
    categories: next.categories ?? base.categories,
    alert_rules: next.alert_rules ?? base.alert_rules,
    upserts: { ...base.upserts },
    deletes: { ...base.deletes },
  };
  for (const table of ARRAY_TABLES) {
    const rows = new Map((merged.upserts[table] ?? []).map((row) => [String(row.id), row]));
    for (const row of next.upserts[table] ?? []) rows.set(String(row.id), row);
    const deleted = new Set([...(merged.deletes[table] ?? []), ...(next.deletes[table] ?? [])]);
    for (const id of deleted) rows.delete(id);
    if (rows.size) merged.upserts[table] = [...rows.values()];
    else delete merged.upserts[table];
    const remainingDeletes = [...deleted].filter((id) => !(next.upserts[table] ?? []).some((row) => String(row.id) === id));
    if (remainingDeletes.length) merged.deletes[table] = remainingDeletes;
    else delete merged.deletes[table];
  }
  return merged;
}

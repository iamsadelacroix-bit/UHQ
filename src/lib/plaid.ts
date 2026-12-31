import "server-only";
import { decryptSecret, encryptSecret } from "./crypto";
import { addDays } from "./dates";
import { accountBalance, accountType, matchTransactions, plaidHash, type PlaidAccount, type PlaidTransaction, type SavedTransaction } from "./plaid-map";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface PlaidItem {
  item_id: string;
  access_token: string;
  institution: string;
  cursor: string | null;
  /** The bank wants the person to sign in again before it shares anything new. */
  needs_login?: boolean;
  synced_at?: string | null;
}

export function plaidEnv(): "sandbox" | "production" {
  return process.env.PLAID_ENV === "production" ? "production" : "sandbox";
}

/** Only the admin can connect banks until PLAID_OPEN_TO_ALL is "true" (the free plan has 10 connections in total). */
export function plaidAllowed(admin: boolean): boolean {
  if (!process.env.PLAID_CLIENT_ID || !process.env.PLAID_SECRET) return false;
  return admin || process.env.PLAID_OPEN_TO_ALL === "true";
}

export class PlaidError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export async function plaidRequest<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`https://${plaidEnv()}.plaid.com${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID ?? "", "PLAID-SECRET": process.env.PLAID_SECRET ?? "" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new PlaidError(json.error_code ?? "UNKNOWN", json.display_message ?? "The bank connection did not respond.");
  return json as T;
}

export async function loadItems(service: SupabaseClient, userId: string): Promise<PlaidItem[]> {
  const row = await service.from("connection_secrets").select("encrypted_payload").eq("user_id", userId).eq("provider", "plaid").maybeSingle();
  if (row.error) throw row.error;
  return row.data ? (JSON.parse(decryptSecret(row.data.encrypted_payload)) as PlaidItem[]) : [];
}

export async function saveItems(service: SupabaseClient, userId: string, items: PlaidItem[]) {
  const saved = items.length
    ? await service.from("connection_secrets").upsert({ user_id: userId, provider: "plaid", encrypted_payload: encryptSecret(JSON.stringify(items)), updated_at: new Date().toISOString() })
    : await service.from("connection_secrets").delete().eq("user_id", userId).eq("provider", "plaid");
  if (saved.error) throw saved.error;
}

const GONE = ["ITEM_NOT_FOUND", "INVALID_ACCESS_TOKEN"];
const SIGN_IN_AGAIN = ["ITEM_LOGIN_REQUIRED", "PENDING_EXPIRATION", "PENDING_DISCONNECT"];

/** Closes one bank, or every bank when no id is given. A bank already closed at Plaid counts as done. */
export async function removeItems(service: SupabaseClient, userId: string, itemId?: string) {
  const items = await loadItems(service, userId);
  const closing = items.filter((item) => !itemId || item.item_id === itemId);
  for (const item of closing) {
    try {
      await plaidRequest("/item/remove", { access_token: item.access_token });
    } catch (error) {
      if (!(error instanceof PlaidError) || !GONE.includes(error.code)) throw error;
    }
  }
  await saveItems(service, userId, items.filter((item) => !closing.includes(item)));
  return closing.map((item) => item.item_id);
}

/** Updates every bank. Returns the names that need attention. */
export async function syncBanks(service: SupabaseClient, userId: string, today: string) {
  const items = await loadItems(service, userId);
  const failed: string[] = [];
  const signIn: string[] = [];
  for (const item of items) {
    try {
      await syncItem(service, userId, item, today);
      item.needs_login = false;
      item.synced_at = new Date().toISOString();
    } catch (error) {
      item.needs_login = error instanceof PlaidError && SIGN_IN_AGAIN.includes(error.code);
      (item.needs_login ? signIn : failed).push(item.institution);
    }
  }
  // A bank may have been added or removed while this ran, so update only the ones still there.
  if (items.length) {
    const latest = await loadItems(service, userId);
    const done = new Map(items.map((item) => [item.item_id, item]));
    await saveItems(service, userId, latest.map((item) => done.get(item.item_id) ?? item));
  }
  return { failed, signIn };
}

/** Pulls balances and new transactions for one bank, then moves its cursor forward. */
export async function syncItem(service: SupabaseClient, userId: string, item: PlaidItem, today: string) {
  const stamp = new Date().toISOString();
  const { accounts } = await plaidRequest<{ accounts: PlaidAccount[] }>("/accounts/get", { access_token: item.access_token });

  const known = await service.from("accounts").select("id, plaid_account_id").eq("user_id", userId).eq("plaid_item_id", item.item_id);
  if (known.error) throw known.error;
  const accountIds = new Map((known.data ?? []).map((row) => [String(row.plaid_account_id), String(row.id)]));
  const accountRows = accounts.map((account) => {
    const id = accountIds.get(account.account_id) ?? crypto.randomUUID();
    accountIds.set(account.account_id, id);
    return {
      id,
      user_id: userId,
      name: account.mask ? `${account.name} ··${account.mask}` : account.name,
      type: accountType(account),
      balance: accountBalance(account),
      as_of: today,
      institution: item.institution,
      plaid_item_id: item.item_id,
      plaid_account_id: account.account_id,
      updated_at: stamp,
    };
  });
  if (accountRows.length) {
    const saved = await service.from("accounts").upsert(accountRows, { onConflict: "user_id,id" });
    if (saved.error) throw saved.error;
  }

  let cursor = item.cursor;
  for (let page = 0; page < 20; page += 1) {
    const result = await plaidRequest<{ added: PlaidTransaction[]; modified: PlaidTransaction[]; removed: { transaction_id: string }[]; next_cursor: string; has_more: boolean }>(
      "/transactions/sync",
      { access_token: item.access_token, count: 500, ...(cursor ? { cursor } : {}) },
    );
    const changed = [...result.added, ...result.modified];
    if (changed.length) {
      const hashes = changed.flatMap((tx) => [tx.transaction_id, tx.pending_transaction_id]).filter((id): id is string => Boolean(id)).map(plaidHash);
      const columns = "id, date, description, amount, category, import_hash";
      const saved: SavedTransaction[] = [];
      for (let from = 0; from < hashes.length; from += 100) {
        const found = await service.from("transactions").select(columns).eq("user_id", userId).in("import_hash", hashes.slice(from, from + 100));
        if (found.error) throw found.error;
        saved.push(...((found.data ?? []) as SavedTransaction[]));
      }
      const dates = changed.map((tx) => tx.date).sort();
      const byHand = await service.from("transactions").select(columns).eq("user_id", userId).in("source", ["manual", "csv"]).gte("date", addDays(dates[0], -3)).lte("date", addDays(dates[dates.length - 1], 3));
      if (byHand.error) throw byHand.error;
      const rules = await service.from("category_rules").select("pattern, category").eq("user_id", userId);
      if (rules.error) throw rules.error;
      const numbers = (rows: SavedTransaction[]) => rows.map((row) => ({ ...row, amount: Number(row.amount) }));
      const rows = matchTransactions({ changed, saved: numbers(saved), byHand: numbers((byHand.data ?? []) as SavedTransaction[]), rules: rules.data ?? [], newId: () => crypto.randomUUID() })
        .map(({ plaid_account_id, ...row }) => ({ ...row, user_id: userId, account_id: accountIds.get(plaid_account_id) ?? null, source: "plaid", updated_at: stamp }));
      const stored = await service.from("transactions").upsert(rows, { onConflict: "user_id,id" });
      if (stored.error) throw stored.error;
    }
    if (result.removed.length) {
      const gone = await service.from("transactions").delete().eq("user_id", userId).in("plaid_transaction_id", result.removed.map((tx) => tx.transaction_id));
      if (gone.error) throw gone.error;
    }
    cursor = result.next_cursor || cursor;
    if (!result.has_more) break;
  }
  item.cursor = cursor;
}

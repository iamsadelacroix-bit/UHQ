import "server-only";
import { decryptSecret, encryptSecret } from "./crypto";
import { accountBalance, accountType, category, type PlaidAccount, type PlaidTransaction } from "./plaid-map";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface PlaidItem {
  item_id: string;
  access_token: string;
  institution: string;
  cursor: string | null;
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

export async function removeItems(service: SupabaseClient, userId: string) {
  const items = await loadItems(service, userId);
  for (const item of items) await plaidRequest("/item/remove", { access_token: item.access_token });
  await saveItems(service, userId, []);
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
      const hashes = changed.map((tx) => `plaid:${tx.transaction_id}`);
      const existing: { id: string; import_hash: string; category: string }[] = [];
      for (let from = 0; from < hashes.length; from += 100) {
        const found = await service.from("transactions").select("id, import_hash, category").eq("user_id", userId).in("import_hash", hashes.slice(from, from + 100));
        if (found.error) throw found.error;
        existing.push(...(found.data ?? []));
      }
      const byHash = new Map(existing.map((row) => [row.import_hash, row]));
      const rows = changed.map((tx) => {
        const hash = `plaid:${tx.transaction_id}`;
        const before = byHash.get(hash);
        return {
          id: before?.id ?? crypto.randomUUID(),
          user_id: userId,
          account_id: accountIds.get(tx.account_id) ?? null,
          date: tx.date,
          description: tx.merchant_name || tx.name,
          // Plaid counts money going out as positive; Life HQ counts it as negative.
          amount: -tx.amount,
          category: before?.category ?? category(tx),
          pending: tx.pending,
          source: "plaid",
          import_hash: hash,
          plaid_transaction_id: tx.transaction_id,
          updated_at: stamp,
        };
      });
      const saved = await service.from("transactions").upsert(rows, { onConflict: "user_id,id" });
      if (saved.error) throw saved.error;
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

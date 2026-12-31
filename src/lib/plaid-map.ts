import { diffDays } from "./dates";
import { applyCategoryRules } from "./money";
import type { AccountType } from "./types";

export interface PlaidAccount {
  account_id: string;
  name: string;
  mask: string | null;
  type: string;
  subtype: string | null;
  balances: { available: number | null; current: number | null };
}

export interface PlaidTransaction {
  transaction_id: string;
  account_id: string;
  date: string;
  name: string;
  merchant_name?: string | null;
  amount: number;
  pending: boolean;
  pending_transaction_id?: string | null;
  personal_finance_category?: { primary?: string; detailed?: string } | null;
}

export function accountType(account: PlaidAccount): AccountType {
  if (account.type === "credit") return "credit";
  if (account.type === "depository") return account.subtype === "checking" ? "checking" : "savings";
  return "other";
}

/** Money you can use in a deposit account; the amount owed on a card. */
export function accountBalance(account: PlaidAccount): number {
  const { available, current } = account.balances;
  return (account.type === "depository" ? available ?? current : current) ?? 0;
}

export function category(tx: PlaidTransaction): string {
  const primary = tx.personal_finance_category?.primary ?? "";
  const detailed = tx.personal_finance_category?.detailed ?? "";
  if (primary === "INCOME") return "Income";
  if (primary === "TRANSFER_IN" || primary === "TRANSFER_OUT") return "Transfer";
  if (primary === "FOOD_AND_DRINK") return detailed.endsWith("GROCERIES") ? "Groceries" : "Dining";
  if (primary === "TRANSPORTATION") return "Transport";
  if (primary === "RENT_AND_UTILITIES" || primary === "LOAN_PAYMENTS") return "Bills";
  if (primary === "GENERAL_MERCHANDISE") return "Shopping";
  if (primary === "MEDICAL") return "Health";
  return "Other";
}

export interface SavedTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: string;
  import_hash: string;
}

export const plaidHash = (id: string) => `plaid:${id}`;

/**
 * Turns bank transactions into Life HQ rows without doubling anything up:
 * a charge that has posted takes over its pending row, and a spend already typed in or imported
 * (same amount, within 3 days) becomes the bank's row, keeping the person's own words and category.
 */
export function matchTransactions(input: {
  changed: PlaidTransaction[];
  saved: SavedTransaction[];
  byHand: SavedTransaction[];
  rules: { pattern: string; category: string }[];
  newId: () => string;
}) {
  const saved = new Map(input.saved.map((row) => [row.import_hash, row]));
  const byHand = [...input.byHand];
  const rows = new Map<string, SavedTransaction & { plaid_account_id: string; plaid_transaction_id: string; pending: boolean }>();
  for (const tx of input.changed) {
    // Plaid counts money going out as positive; Life HQ counts it as negative.
    const amount = -tx.amount;
    const known = saved.get(plaidHash(tx.transaction_id)) ?? (tx.pending_transaction_id ? saved.get(plaidHash(tx.pending_transaction_id)) : undefined);
    let before = known;
    if (!before) {
      const at = byHand.findIndex((row) => Math.round(row.amount * 100) === Math.round(amount * 100) && Math.abs(diffDays(row.date, tx.date)) <= 3);
      if (at >= 0) before = byHand.splice(at, 1)[0];
    }
    const name = tx.merchant_name || tx.name;
    const row = {
      id: before?.id ?? input.newId(),
      date: before && !known ? before.date : tx.date,
      description: before?.description ?? name,
      amount,
      category: before && before.category !== "Other" ? before.category : applyCategoryRules(name, input.rules, category(tx)),
      import_hash: plaidHash(tx.transaction_id),
      plaid_transaction_id: tx.transaction_id,
      plaid_account_id: tx.account_id,
      pending: tx.pending,
    };
    saved.set(row.import_hash, row);
    rows.set(row.id, row);
  }
  return [...rows.values()];
}

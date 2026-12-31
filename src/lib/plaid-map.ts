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

import { nextMonthDay } from "./dates";
import { nowIso, uid } from "./ids";
import { parseAmount, safeToSpend, savePayday, type SafeToSpend } from "./money";
import type { LifeData, Settings } from "./types";

export interface SpendSetup {
  cadence: NonNullable<Settings["payday_cadence"]>;
  payday: string;
  /** For twice a month. */
  days?: [number, number];
  /** What is in checking now. Left out when an account is already there. */
  balance?: string;
  bills: { name: string; amount: string; day: string }[];
}

/** What is still missing, in plain words, or "" when it can be saved. */
export function setupProblem(input: SpendSetup): string {
  if (input.cadence !== "semimonthly" && !input.payday) return "Pick your next payday.";
  if (input.cadence === "semimonthly" && input.days && input.days[0] === input.days[1]) return "Pick two different paydays.";
  if (input.balance !== undefined && !/^-?\$?[\d,]*\.?\d+$/.test(input.balance.trim())) return "Type what is in your checking account, like 850.";
  for (const bill of input.bills) {
    if (!bill.name.trim() && !bill.amount.trim() && !bill.day.trim()) continue;
    const name = bill.name.trim() || "Each bill";
    const day = Number(bill.day);
    if (!bill.name.trim()) return "Give each bill a name.";
    if (!parseAmount(bill.amount)) return `${name} needs an amount.`;
    if (!Number.isInteger(day) || day < 1 || day > 31) return `${name} needs a day of the month, from 1 to 31.`;
  }
  return "";
}

export function applySpendSetup(draft: LifeData, input: SpendSetup, today: string) {
  const stamp = nowIso();
  savePayday(draft, input);
  if (input.balance !== undefined) {
    draft.accounts.push({ id: uid(), name: "Checking", type: "checking", balance: Number(input.balance.replace(/[$,\s]/g, "")), as_of: today, institution: "", plaid_item_id: null, plaid_account_id: null, updated_at: stamp });
  }
  for (const bill of input.bills) {
    const amount = parseAmount(bill.amount);
    if (!bill.name.trim() || !amount) continue;
    draft.bills.push({ id: uid(), name: bill.name.trim(), amount, amount_varies: false, due_date: nextMonthDay(Number(bill.day), today), repeat: "monthly", autopay: false, paid_dates: [], updated_at: stamp });
  }
}

/** The daily amount these answers would give, worked out exactly the way the app does after saving. */
export function previewSpend(data: LifeData, input: SpendSetup, today: string): SafeToSpend | null {
  if (setupProblem(input)) return null;
  const copy = structuredClone(data);
  applySpendSetup(copy, input, today);
  return safeToSpend(copy, today);
}

import { addDays, diffDays, todayISO, weekdayIndex } from "./dates";
import type { Account, Bill, Debt, LifeData, Settings, Transaction } from "./types";

export function formatMoney(amount: number, hide = false): string {
  if (hide) return "Hidden";
  const formatted = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Math.abs(amount));
  return amount < 0 ? `-${formatted}` : formatted;
}

export function checkingBalance(accounts: Account[]): number {
  const linked = accounts.some((account) => account.type === "checking" && account.plaid_account_id);
  return accounts
    .filter((account) => account.type === "cash" || (account.type === "checking" && (!linked || Boolean(account.plaid_account_id))))
    .reduce((sum, account) => sum + account.balance, 0);
}

export function latestBankDate(accounts: Account[]): string | null {
  if (!accounts.length) return null;
  return accounts.map((account) => account.as_of).sort().at(-1) ?? null;
}

export function bankDataStale(accounts: Account[], today = todayISO()): boolean {
  const latest = latestBankDate(accounts);
  if (!latest) return false;
  return diffDays(latest, today) > 3;
}

export function nextPayday(settings: Settings, today = todayISO()): string | null {
  if (!settings.payday_cadence) return null;
  if (settings.payday_cadence === "monthly") {
    const day = settings.payday_anchor ? Number(settings.payday_anchor.slice(8, 10)) : 1;
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));
    const candidate = `${today.slice(0, 7)}-${String(Math.min(day, 28)).padStart(2, "0")}`;
    if (candidate >= today) return candidate;
    const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
    return `${next}-${String(Math.min(day, 28)).padStart(2, "0")}`;
  }
  if (settings.payday_cadence === "semimonthly") {
    const day = Number(today.slice(8, 10));
    if (day < 15) return `${today.slice(0, 7)}-15`;
    const last = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate();
    if (day < last) return `${today.slice(0, 7)}-${String(last).padStart(2, "0")}`;
    const nextMonth = addDays(`${today.slice(0, 7)}-28`, 10).slice(0, 7);
    return `${nextMonth}-15`;
  }
  const weekday = settings.payday_weekday ?? 5;
  let cursor = today;
  for (let i = 0; i < 21; i += 1) {
    if (weekdayIndex(cursor) === weekday) {
      if (settings.payday_cadence === "weekly") return cursor;
      const anchor = settings.payday_anchor ?? cursor;
      const delta = Math.abs(diffDays(anchor, cursor));
      if (delta % 14 === 0) return cursor;
    }
    cursor = addDays(cursor, 1);
  }
  return null;
}

export function billsDueBefore(bills: Bill[], today: string, payday: string): Bill[] {
  return bills.filter((bill) => {
    const paid = bill.paid_dates.includes(bill.due_date) || bill.paid_dates.some((date) => date >= today && date <= payday);
    return !paid && bill.due_date >= today && bill.due_date < payday;
  });
}

export function debtMinimumsDueBefore(debts: Debt[], today: string, payday: string): number {
  return debts.reduce((sum, debt) => {
    let cursor = today;
    while (cursor < payday) {
      if (Number(cursor.slice(8, 10)) === debt.due_day) return sum + debt.minimum_payment;
      cursor = addDays(cursor, 1);
    }
    return sum;
  }, 0);
}

export interface SafeToSpend {
  amount: number | null;
  overBy: number;
  days: number | null;
  payday: string | null;
  checking: number;
  bills: number;
  savings: number;
  debtMins: number;
  buffer: number;
  formula: string;
}

export function safeToSpend(data: LifeData, today = todayISO()): SafeToSpend {
  const checking = checkingBalance(data.accounts);
  const payday = nextPayday(data.settings, today);
  const formula =
    "(checking − bills due before next payday − planned savings − debt minimums due before payday − buffer) ÷ days until payday";
  if (!payday) {
    return {
      amount: null,
      overBy: 0,
      days: null,
      payday: null,
      checking,
      bills: 0,
      savings: data.settings.planned_savings,
      debtMins: 0,
      buffer: data.settings.buffer,
      formula,
    };
  }
  const days = Math.max(1, diffDays(today, payday) || 1);
  const bills = billsDueBefore(data.bills, today, payday).reduce((sum, bill) => sum + bill.amount, 0);
  const debtMins = debtMinimumsDueBefore(data.debts, today, payday);
  const leftover =
    checking - bills - data.settings.planned_savings - debtMins - data.settings.buffer;
  const perDay = leftover / days;
  return {
    amount: perDay < 0 ? 0 : perDay,
    overBy: perDay < 0 ? Math.abs(leftover) : 0,
    days,
    payday,
    checking,
    bills,
    savings: data.settings.planned_savings,
    debtMins,
    buffer: data.settings.buffer,
    formula,
  };
}

export function spentInRange(transactions: Transaction[], start: string, end: string, category?: string): number {
  return transactions
    .filter((tx) => tx.date >= start && tx.date <= end && tx.amount < 0 && tx.category !== "Transfer" && tx.category !== "Income")
    .filter((tx) => (category ? tx.category === category : true))
    .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
}

export function importHash(account: string, date: string, amount: number, description: string): string {
  return `${account}|${date}|${amount.toFixed(2)}|${description.trim().toLowerCase()}`;
}

export function applyCategoryRules(description: string, rules: { pattern: string; category: string }[], fallback = "Other"): string {
  const text = description.toLowerCase();
  const match = rules.find((rule) => text.includes(rule.pattern.toLowerCase()));
  return match?.category ?? fallback;
}

/** Reads what someone types for money: "12.50", "$1,200", "12,50". Returns null when it isn't an amount above zero. */
export function parseAmount(text: string): number | null {
  let value = text.replace(/[$\s]/g, "");
  if (/^\d+,\d{1,2}$/.test(value)) value = value.replace(",", ".");
  value = value.replace(/,(?=\d{3}(\D|$))/g, "");
  if (!/^\d*\.?\d+$|^\d+\.$/.test(value)) return null;
  const amount = Math.round(Number(value) * 100) / 100;
  return amount > 0 ? amount : null;
}

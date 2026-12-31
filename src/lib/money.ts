import { addDays, addMonths, diffDays, nextMonthDay, todayISO, weekdayIndex } from "./dates";
import { nowIso } from "./ids";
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

export function paydayDays(settings: Settings): [number, number] {
  return settings.prefs?.paydayDays ?? [15, 31];
}

/** What to leave in checking. Older accounts were given $50 without being asked, so that only counts once it is picked. */
export function keepBack(settings: Settings): number {
  return settings.buffer === 50 && !settings.prefs?.keepBackSet ? 0 : settings.buffer;
}

export function savePayday(draft: LifeData, input: { cadence: Settings["payday_cadence"]; payday: string; days?: [number, number] }) {
  draft.settings.payday_cadence = input.cadence;
  if (input.cadence === "semimonthly") {
    if (input.days) draft.settings.prefs.paydayDays = input.days;
  } else if (input.cadence && input.payday) {
    draft.settings.payday_anchor = input.payday;
    draft.settings.payday_weekday = weekdayIndex(input.payday);
  }
}

export function nextPayday(settings: Settings, today = todayISO()): string | null {
  if (!settings.payday_cadence) return null;
  if (settings.payday_cadence === "monthly") return nextMonthDay(settings.payday_anchor ? Number(settings.payday_anchor.slice(8, 10)) : 1, today);
  if (settings.payday_cadence === "semimonthly") {
    return paydayDays(settings).map((day) => nextMonthDay(day, addDays(today, 1))).sort()[0];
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

function billDateAt(bill: Bill, turn: number): string {
  if (bill.repeat === "weekly") return addDays(bill.due_date, turn * 7);
  return addMonths(bill.due_date, bill.repeat === "yearly" ? turn * 12 : turn);
}

/** The next date this bill still needs paying, or null once a one-time bill is paid. Autopay bills count as paid once their day passes. */
export function nextUnpaid(bill: Bill, today: string): string | null {
  const settled = (date: string) => bill.paid_dates.includes(date) || (bill.autopay && date < today);
  if (bill.repeat === "none") return settled(bill.due_date) ? null : bill.due_date;
  for (let turn = 0; turn < 3000; turn += 1) {
    const date = billDateAt(bill, turn);
    if (!settled(date)) return date;
  }
  return null;
}

/** Bills still to pay, each with the date it is next due, soonest first. */
export function unpaidBills(bills: Bill[], today: string): (Bill & { due: string })[] {
  return bills
    .flatMap((bill) => {
      const due = nextUnpaid(bill, today);
      return due ? [{ ...bill, due }] : [];
    })
    .sort((a, b) => a.due.localeCompare(b.due));
}

/** Every time a bill falls between two dates, repeats included. */
export function billsBetween(bills: Bill[], from: string, to: string): (Bill & { due: string; paid: boolean })[] {
  return bills
    .flatMap((bill) => {
      const rows: (Bill & { due: string; paid: boolean })[] = [];
      for (let turn = 0; turn < (bill.repeat === "none" ? 1 : 3000); turn += 1) {
        const due = billDateAt(bill, turn);
        if (due > to) break;
        if (due >= from) rows.push({ ...bill, due, paid: bill.paid_dates.includes(due) });
      }
      return rows;
    })
    .sort((a, b) => a.due.localeCompare(b.due));
}

export function payBill(draft: LifeData, id: string, today: string) {
  const bill = draft.bills.find((row) => row.id === id);
  const due = bill ? nextUnpaid(bill, today) : null;
  if (!bill || !due) return;
  bill.paid_dates = [...bill.paid_dates, due].sort();
  bill.updated_at = nowIso();
}

export function undoPayment(draft: LifeData, id: string) {
  const bill = draft.bills.find((row) => row.id === id);
  if (!bill) return;
  bill.paid_dates = [...bill.paid_dates].sort().slice(0, -1);
  bill.updated_at = nowIso();
}

/** Bills to cover before payday, including any that are already late. */
export function billsDueBefore(bills: Bill[], today: string, payday: string): (Bill & { due: string })[] {
  return unpaidBills(bills, today).filter((bill) => bill.due < payday);
}

/** The budget period that holds today, so a budget made weeks ago keeps working. */
export function budgetPeriod(line: { period_start: string; period_end: string } | undefined, today: string): { start: string; end: string } {
  if (!line?.period_start || !line.period_end || line.period_end < line.period_start) return { start: today, end: addDays(today, 6) };
  const length = diffDays(line.period_start, line.period_end) + 1;
  const turns = today > line.period_end ? Math.floor(diffDays(line.period_start, today) / length) : 0;
  const start = addDays(line.period_start, turns * length);
  return { start, end: addDays(start, length - 1) };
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

/** Everyday spending comes out of checking when there is one. */
export function spendingAccountId(accounts: Account[]): string | null {
  return (accounts.find((account) => account.type === "checking") ?? accounts[0])?.id ?? null;
}

/**
 * Checking, less anything logged by hand since each balance was last set.
 * Once the balance is typed again or the bank refreshes it, it already includes that spending.
 */
export function availableChecking(data: Pick<LifeData, "accounts" | "transactions">, today = todayISO()): number {
  const since = data.transactions.reduce((sum, tx) => {
    if (tx.source !== "manual" || tx.amount >= 0 || tx.category === "Transfer" || tx.date > today) return sum;
    const account = data.accounts.find((item) => item.id === tx.account_id);
    if (!account || account.type !== "checking" || tx.date < account.as_of || Date.parse(tx.updated_at) <= Date.parse(account.updated_at)) return sum;
    return sum - tx.amount;
  }, 0);
  return checkingBalance(data.accounts) - since;
}

export function safeToSpend(data: LifeData, today = todayISO()): SafeToSpend {
  const checking = availableChecking(data, today);
  const payday = nextPayday(data.settings, today);
  const formula =
    "(checking − bills due before next payday − planned savings − debt minimums due before payday − money you keep back) ÷ days until payday";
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
      buffer: keepBack(data.settings),
      formula,
    };
  }
  const days = Math.max(1, diffDays(today, payday) || 1);
  const bills = billsDueBefore(data.bills, today, payday).reduce((sum, bill) => sum + bill.amount, 0);
  const debtMins = debtMinimumsDueBefore(data.debts, today, payday);
  const leftover =
    checking - bills - data.settings.planned_savings - debtMins - keepBack(data.settings);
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
    buffer: keepBack(data.settings),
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

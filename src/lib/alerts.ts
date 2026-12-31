import { addDays, todayISO } from "./dates";
import { budgetPeriod, availableChecking, formatMoney, spentInRange, unpaidBills } from "./money";
import { nowIso, uid } from "./ids";
import type { AlertItem, LifeData } from "./types";

export function computeAlerts(data: LifeData, today = todayISO()): AlertItem[] {
  const rules = data.alert_rules;
  const existing = new Map(
    data.alerts.filter((alert) => alert.created_at.slice(0, 10) === today).map((alert) => [alert.type + (alert.related_id ?? ""), alert]),
  );
  const next: AlertItem[] = [];
  const push = (type: string, message: string, related_id: string | null) => {
    const key = type + (related_id ?? "");
    const prior = existing.get(key) ?? data.alerts.find((alert) => alert.type === type && alert.related_id === related_id && !alert.dismissed_at);
    if (prior?.dismissed_at && prior.created_at.slice(0, 10) === today) return;
    next.push(
      prior ?? {
        id: uid(),
        type,
        message,
        related_id,
        created_at: nowIso(),
        dismissed_at: null,
        updated_at: nowIso(),
      },
    );
  };

  const checking = availableChecking(data, today);
  if (data.accounts.length && checking < rules.checking_floor) {
    push("checking_floor", `Checking is under $${rules.checking_floor}.`, null);
  }
  for (const bill of unpaidBills(data.bills, today)) {
    if (bill.due <= addDays(today, rules.bill_days) && checking < bill.amount) {
      push("bill_uncovered", `${bill.name} is ${bill.due < today ? "overdue" : "due soon"} and the current balance may not cover it.`, bill.id);
    }
  }
  for (const line of data.budgets) {
    const period = budgetPeriod(line, today);
    const spent = spentInRange(data.transactions, period.start, period.end, line.category);
    if (line.amount > 0 && spent >= line.amount) push("budget_100", `${line.category} is at 100% of budget.`, line.id);
    else if (line.amount > 0 && spent >= line.amount * 0.8) push("budget_80", `${line.category} is at 80% of budget.`, line.id);
  }
  for (const tx of data.transactions) {
    if (tx.date === today && tx.amount < 0 && Math.abs(tx.amount) >= rules.purchase_over) {
      push("purchase", `A purchase of ${formatMoney(Math.abs(tx.amount))} is over the ${formatMoney(rules.purchase_over)} alert.`, tx.id);
    }
  }
  for (const credential of data.credentials) {
    if (credential.expires && credential.expires <= addDays(today, 30) && credential.expires >= today) {
      push("credential", `${credential.name} expires within 30 days.`, credential.id);
    }
  }
  const kept = data.alerts.filter((alert) => alert.dismissed_at || alert.created_at.slice(0, 10) !== today);
  const merged = [...kept];
  for (const alert of next) {
    if (!merged.some((item) => item.id === alert.id)) merged.push(alert);
  }
  return merged;
}

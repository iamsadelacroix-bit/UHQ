"use client";

import Link from "next/link";
import { useState } from "react";
import { addDays, diffDays, formatShort } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { dedupeImport, guessMapping, mapRows, parseCsv, type CsvMapping } from "@/lib/csv";
import { nowIso, uid } from "@/lib/ids";
import { bankDataStale, billsDueBefore, budgetPeriod, formatMoney, latestBankDate, payBill, safeToSpend, spentInRange, undoPayment, unpaidBills } from "@/lib/money";
import { BankConnect } from "@/components/bank-connect";
import { PaydayPlan } from "@/components/payday-plan";
import { SpendSetupForm } from "@/components/spend-setup";
import { useLife } from "@/lib/store";
import type { Account, Bill, Debt, SavingsGoal, Subscription } from "@/lib/types";
import { FormSheet, type SheetField } from "../form-sheet";
import { Button, Card, Empty, Field, ListRow, PageTitle, Progress, SegNav, Tabs, inputClass } from "../ui";

const LINKS = [
  { id: "/money", label: "Overview" },
  { id: "/money/budget", label: "Budget" },
  { id: "/money/bills", label: "Bills" },
  { id: "/money/savings", label: "Savings" },
  { id: "/money/debt", label: "Debt" },
  { id: "/money/transactions", label: "Transactions" },
  { id: "/money/alerts", label: "Alerts" },
];

export function MoneyNav({ current }: { current: string }) {
  return <SegNav items={LINKS} current={current} />;
}

export function MoneyOverviewScreen() {
  const { data } = useLife();
  const { today } = useToday();
  const hide = data.settings.hide_amounts;
  const spend = safeToSpend(data, today);
  const asOf = latestBankDate(data.accounts);
  const [showFormula, setShowFormula] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [adding, setAdding] = useState(false);
  const period = budgetPeriod(data.budgets[0], today);
  const weekSpent = data.budgets.reduce((sum, line) => sum + spentInRange(data.transactions, period.start, period.end, line.category), 0);
  const weekBudget = data.budgets.reduce((sum, line) => sum + line.amount, 0);

  if (!data.accounts.length) {
    return (
      <div>
        <PageTitle title="Money" />
        <MoneyNav current="/money" />
        <Empty title="Your money space is ready ✨ Add an account or import a statement to see what is safe to spend." action={<Button onClick={() => setAdding(true)}>+ Add now</Button>} />
        <div className="mt-3"><BankConnect /></div>
        {adding ? <AccountSheet onClose={() => setAdding(false)} /> : null}
        {data.settings.payday_cadence ? <div className="mt-3"><PaydayPlan /></div> : <Card className="mt-3 grid gap-3"><h2 className="font-heading text-xl">What can I spend each day?</h2><SpendSetupForm /></Card>}
      </div>
    );
  }

  const taken = [
    spend.bills ? `${formatMoney(spend.bills, hide)} bills` : "",
    spend.debtMins ? `${formatMoney(spend.debtMins, hide)} debt payments` : "",
    spend.savings ? `${formatMoney(spend.savings, hide)} savings` : "",
    spend.buffer ? `${formatMoney(spend.buffer, hide)} kept back` : "",
  ].filter(Boolean);
  const checking = data.accounts.find((account) => account.type === "checking");
  const weekBills = billsDueBefore(data.bills, today, addDays(today, 8));
  const weekBillTotal = weekBills.reduce((sum, bill) => sum + bill.amount, 0);
  const fund = data.savings_goals[0];
  const recent = [...data.transactions].filter((tx) => tx.amount < 0).sort((a, b) => b.date.localeCompare(a.date))[0];
  const left = Math.max(0, weekBudget - weekSpent);

  return (
    <div className="hub-money page-enter grid gap-3">
      <PageTitle kicker={asOf ? `Updated ${formatShort(asOf)}` : "Money"} title="Money"  />
      <MoneyNav current="/money" />
      {bankDataStale(data.accounts, today) ? <p className="text-sm">Bank data may be out of date.</p> : null}
      <section className="money-hero">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold tracking-[0.12em]">SAFE TO SPEND TODAY</p>
          <button className="hero-pill" onClick={() => setShowFormula(!showFormula)}>How it works</button>
        </div>
        {spend.amount == null ? <div className="mt-3"><p>Balance only until payday is set: {formatMoney(spend.checking, hide)}.</p><div className="mt-3"><SpendSetupForm /></div></div>
          : spend.overBy ? <p className="amt">$0, over plan by {formatMoney(spend.overBy, hide)}</p>
          : <div className="money-amt-row"><p className="amt">{formatMoney(spend.amount, hide)}</p>{checking ? <p className="text-sm font-semibold">Checking {formatMoney(checking.balance, hide)}</p> : null}</div>}
        {spend.payday ? <p className="text-sm">{taken.length ? `After ${taken.join(", ")}, until` : "Until"} payday {formatShort(spend.payday)}</p> : null}
        <div className="bar-track mt-3"><div className="bar-fill" style={{ width: `${Math.min(100, Math.max(8, ((spend.amount ?? 0) / Math.max(1, spend.checking)) * 100))}%` }} /></div>
        {showFormula ? <p className="mt-3 text-sm">{spend.formula}. Checking {formatMoney(spend.checking, hide)}, bills {formatMoney(spend.bills, hide)}, savings {formatMoney(spend.savings, hide)}, debt minimums {formatMoney(spend.debtMins, hide)}, kept back {formatMoney(spend.buffer, hide)}, days {spend.days ?? "—"}.</p> : null}
      </section>
      {spend.payday ? <PaydayPlan /> : null}
      <section className="stat-card">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl">Weekly budget</h2>
          {data.budgets.length ? <span className="mini-badge sage">{formatMoney(left, hide)} left</span> : null}
        </div>
        {data.budgets.slice(0, 3).map((line, index) => {
          const used = spentInRange(data.transactions, period.start, period.end, line.category);
          const tone = ["", "coral", "orchid", "sage", "gold"][index % 5];
          return (
            <div key={line.id} className="budget-line">
              <div className="row"><span>{line.category}</span><span>{formatMoney(used, hide)} / {formatMoney(line.amount, hide)}</span></div>
              <div className="bar-track"><div className={`bar-fill ${tone}`} style={{ width: `${Math.min(100, line.amount ? (used / line.amount) * 100 : 0)}%` }} /></div>
            </div>
          );
        })}
        {!data.budgets.length ? <p className="mt-2 text-sm">No budget yet. <Link href="/money/budget" className="font-semibold text-[var(--brand-deep)]">Make one</Link></p> : null}
        {data.budgets.length > 3 ? <Link href="/money/budget" className="mt-3 inline-block text-sm font-semibold text-[var(--brand-deep)]">All categories</Link> : null}
      </section>
      <div className="stat-pair">
        <Link href="/money/bills" className="stat-card">
          <p className="k">Bills this week</p>
          <p className="v">{formatMoney(weekBillTotal, hide)}</p>
          {weekBills.slice(0, 2).map((bill) => <p key={bill.id} className="text-xs text-[var(--ink-muted)]">{bill.name} · {bill.due < today ? "overdue" : formatShort(bill.due)}</p>)}
        </Link>
        <Link href="/money/savings" className="stat-card">
          <p className="k">{fund?.name ?? "Savings"}</p>
          <p className="v">{fund ? formatMoney(fund.saved, hide) : "—"}</p>
          <p className="text-xs text-[var(--ink-muted)]">{fund ? `of ${formatMoney(fund.target, hide)}` : "Add a savings goal"}</p>
          {fund ? <div className="mt-2"><Progress value={fund.target ? (fund.saved / fund.target) * 100 : 0} /></div> : null}
        </Link>
      </div>
      {recent ? (
        <Link href="/money/transactions" className="spend-row">
          <span className="icon-chip">$</span>
          <span><span className="block text-sm font-semibold">{recent.description}</span><span className="block text-xs text-[var(--ink-muted)]">{recent.category} · {formatShort(recent.date)}</span></span>
          <span className="text-sm font-semibold">{formatMoney(recent.amount, hide)}</span>
        </Link>
      ) : null}
      <BankConnect />
      <Card>
        <h2 className="font-heading text-xl">Accounts</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Tap an account to change it or update its balance.</p>
        <div className="mt-3 grid gap-2">
          {data.accounts.map((account) => (
            <ListRow
              key={account.id}
              title={account.name}
              meta={account.institution || account.type}
              trailing={<span className="text-sm font-medium">{formatMoney(account.balance, hide)}</span>}
              onClick={() => setEditing(account)}
            />
          ))}
        </div>
        <Button className="mt-3" variant="soft" onClick={() => setAdding(true)}>Add account</Button>
      </Card>
      {editing || adding ? <AccountSheet key={editing?.id ?? "new"} account={editing ?? undefined} onClose={() => { setEditing(null); setAdding(false); }} /> : null}
    </div>
  );
}

const ACCOUNT_TYPES: { id: Account["type"]; label: string }[] = [
  { id: "checking", label: "Checking" }, { id: "savings", label: "Savings" }, { id: "cash", label: "Cash" }, { id: "credit", label: "Credit card" },
];

function AccountSheet({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { update } = useLife();
  const { today } = useToday();
  const linked = Boolean(account?.plaid_account_id);
  return (
    <FormSheet
      title={account ? `Update ${account.name}` : "Add account"}
      saveLabel={account ? "Save" : "Save account"}
      onClose={onClose}
      start={account ? { name: account.name, type: account.type, balance: String(account.balance) } : {}}
      fields={[
        { key: "name", label: "Account name", required: true },
        { key: "type", label: "Kind of account", type: "select", options: ACCOUNT_TYPES },
        ...(linked ? [] : [{ key: "balance", label: "Balance right now", zero: true, required: true } satisfies SheetField]),
      ]}
      onSave={(values) => {
        const typed = (values.balance ?? "").replace(/[$,\s]/g, "");
        if (!linked && !Number.isFinite(Number(typed || "x"))) return "Balance right now needs to be an amount, like 250 or -40.";
        update((draft) => {
          const row = draft.accounts.find((item) => item.id === account?.id);
          const next = { name: values.name, type: values.type as Account["type"], updated_at: nowIso(), ...(linked ? {} : { balance: Number(typed), as_of: today }) };
          if (row) Object.assign(row, next);
          else draft.accounts.push({ id: uid(), balance: 0, as_of: today, institution: "", plaid_item_id: null, plaid_account_id: null, ...next });
        });
      }}
      onDelete={account && !linked ? () => update((draft) => { draft.accounts = draft.accounts.filter((row) => row.id !== account.id); }) : undefined}
      deleteLabel="Remove account"
    >
      {linked ? <p className="text-sm text-[var(--muted)]">The balance comes from your bank and updates by itself.</p> : null}
    </FormSheet>
  );
}

export function BudgetScreen() {
  const { data, update } = useLife();
  const hide = data.settings.hide_amounts;
  const { today } = useToday();
  const [editing, setEditing] = useState<{ id?: string; category: string; amount: string } | null>(null);
  const period = budgetPeriod(data.budgets[0], today);
  const uncategorized = data.transactions.filter((tx) => tx.amount < 0 && (!tx.category || tx.category === "Other"));
  const total = data.budgets.reduce((sum, line) => sum + line.amount, 0);
  const used = data.budgets.reduce((sum, line) => sum + spentInRange(data.transactions, period.start, period.end, line.category), 0);

  return (
    <div>
      <PageTitle title="Weekly budget" subtitle={data.budgets.length ? `${formatShort(period.start)} to ${formatShort(period.end)}` : undefined} />
      <MoneyNav current="/money/budget" />
      {!data.budgets.length ? (
        <Empty title="Your weekly budget is ready to start ✨ Create the lines and fill in what feels right." action={<Button onClick={() => update((draft) => {
          draft.categories.forEach((category) => {
            if (category === "Income" || category === "Transfer") return;
            draft.budgets.push({ id: uid(), period_start: today, period_end: addDays(today, 6), category, amount: 0, updated_at: nowIso() });
          });
        })}>+ Add now</Button>} />
      ) : (
        <>
          <Card className="mb-3">
            <p className="text-sm">{formatMoney(used, hide)} spent of {formatMoney(total, hide)}</p>
            <div className="mt-2"><Progress value={total ? (used / total) * 100 : 0} /></div>
          </Card>
          <Card>
            <p className="text-sm text-[var(--muted)]">Tap a line to change it.</p>
            {data.budgets.map((line) => {
              const spent = spentInRange(data.transactions, period.start, period.end, line.category);
              const over = line.amount > 0 && spent > line.amount;
              return (
                <button key={line.id} type="button" className="money-line" onClick={() => setEditing({ id: line.id, category: line.category, amount: String(line.amount) })}>
                  <span className="flex justify-between gap-2"><b>{line.category}</b><span>{line.amount ? `${formatMoney(line.amount, hide)} a week` : "Not set"}</span></span>
                  <span className="mt-1 block text-sm text-[var(--muted)]">{formatMoney(spent, hide)} spent{line.amount ? over ? ` · ${formatMoney(spent - line.amount, hide)} over` : ` · ${formatMoney(line.amount - spent, hide)} left` : ""}</span>
                  <span className="mt-2 block"><Progress value={line.amount ? (spent / line.amount) * 100 : 0} /></span>
                </button>
              );
            })}
            <Button className="mt-3" variant="soft" onClick={() => setEditing({ category: "", amount: "" })}>+ Add category</Button>
          </Card>
          {uncategorized.length ? <Link href="/money/transactions" className="tap mt-3 inline-block text-sm font-semibold text-[var(--brand)]">{uncategorized.length} purchase{uncategorized.length === 1 ? " needs" : "s need"} a category</Link> : null}
        </>
      )}
      {editing ? (
        <FormSheet
          title={editing.id ? editing.category : "Add category"}
          onClose={() => setEditing(null)}
          start={editing}
          fields={[...(editing.id ? [] : [{ key: "category", label: "Category name", required: true } satisfies SheetField]), { key: "amount", label: "Amount each week", type: "money", zero: true }]}
          onSave={(values) => {
            if (!editing.id && data.budgets.some((line) => line.category.toLowerCase() === values.category.toLowerCase())) return "That category is already in your budget.";
            update((draft) => {
              const line = draft.budgets.find((row) => row.id === editing.id);
              const amount = Number(values.amount || 0);
              if (line) { line.amount = amount; line.updated_at = nowIso(); return; }
              const known = draft.categories.find((item) => item.toLowerCase() === values.category.toLowerCase());
              if (!known) draft.categories.push(values.category);
              draft.budgets.push({ id: uid(), period_start: period.start, period_end: period.end, category: known ?? values.category, amount, updated_at: nowIso() });
            });
          }}
          onDelete={editing.id ? () => update((draft) => { draft.budgets = draft.budgets.filter((row) => row.id !== editing.id); }) : undefined}
          deleteLabel="Remove from budget"
        />
      ) : null}
    </div>
  );
}

const REPEATS: Record<Bill["repeat"], string> = { none: "One time", weekly: "Every week", monthly: "Every month", yearly: "Every year" };
const repeatOptions = (Object.keys(REPEATS) as Bill["repeat"][]).map((id) => ({ id, label: REPEATS[id] }));

export function BillsScreen() {
  const { data, update } = useLife();
  const hide = data.settings.hide_amounts;
  const { today } = useToday();
  const [editing, setEditing] = useState<Bill | "new" | null>(null);
  const [subscription, setSubscription] = useState<Subscription | "new" | null>(null);
  const unpaid = unpaidBills(data.bills, today);
  const soonEnd = addDays(today, 14);
  const paid = data.bills.filter((bill) => !unpaid.some((row) => row.id === bill.id));
  const bill = editing === "new" ? null : editing;
  const sub = subscription === "new" ? null : subscription;

  function rows(title: string, list: typeof unpaid) {
    if (!list.length) return null;
    return (
      <Card className="mb-3">
        <h2 className="font-heading text-xl">{title}</h2>
        {list.map((row) => {
          const days = diffDays(today, row.due);
          return (
            <div key={row.id} className="bill-row">
              <button type="button" className="min-w-0 flex-1 text-left" aria-label={`Edit ${row.name}`} onClick={() => setEditing(data.bills.find((item) => item.id === row.id) ?? null)}>
                <b className="block">{row.name}</b>
                <span className={`block text-sm ${days < 0 ? "font-semibold text-[var(--danger)]" : "text-[var(--muted)]"}`}>
                  {row.amount_varies ? "About " : ""}{formatMoney(row.amount, hide)} · {days < 0 ? `was due ${formatShort(row.due)}` : days === 0 ? "due today" : `due ${formatShort(row.due)}`}{row.autopay ? " · autopay" : ""}
                </span>
                {row.paid_dates.length ? <span className="block text-sm text-[var(--muted)]">Last paid for {formatShort([...row.paid_dates].sort().at(-1)!)}</span> : null}
              </button>
              <div className="flex flex-col gap-1">
                <Button variant="soft" aria-label={`Mark ${row.name} paid`} onClick={() => update((draft) => payBill(draft, row.id, today))}>Mark paid</Button>
                {row.paid_dates.length ? <button type="button" className="tap text-sm font-semibold text-[var(--brand)]" aria-label={`Undo last payment of ${row.name}`} onClick={() => update((draft) => undoPayment(draft, row.id))}>Undo last</button> : null}
              </div>
            </div>
          );
        })}
      </Card>
    );
  }

  return (
    <div>
      <PageTitle title="Bills & subscriptions" />
      <MoneyNav current="/money/bills" />
      {data.bills.length ? <Button className="mb-4 w-full" onClick={() => setEditing("new")}>+ Add bill</Button> : <Empty title="Bills can live here ✨ Add the first one and due dates will stay in view." action={<Button onClick={() => setEditing("new")}>+ Add now</Button>} />}
      {rows("Overdue", unpaid.filter((row) => row.due < today))}
      {rows("Next two weeks", unpaid.filter((row) => row.due >= today && row.due <= soonEnd))}
      {rows("Later", unpaid.filter((row) => row.due > soonEnd))}
      {paid.length ? (
        <Card className="mb-3">
          <h2 className="font-heading text-xl">Paid</h2>
          {paid.map((row) => <div key={row.id} className="bill-row"><span className="flex-1">{row.name} · {formatMoney(row.amount, hide)}</span><Button variant="ghost" aria-label={`Undo last payment of ${row.name}`} onClick={() => update((draft) => undoPayment(draft, row.id))}>Undo</Button></div>)}
        </Card>
      ) : null}
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Subscriptions</h2>
        {data.subscriptions.map((item) => (
          <button key={item.id} type="button" className="money-line" onClick={() => setSubscription(item)}>
            <span className="flex justify-between gap-2"><b>{item.name}</b><span>{formatMoney(item.amount, hide)}</span></span>
            <span className="block text-sm text-[var(--muted)]">{REPEATS[item.cycle]}</span>
          </button>
        ))}
        {!data.subscriptions.length ? <p className="mt-2 text-sm text-[var(--muted)]">None yet.</p> : null}
        <Button className="mt-3" variant="soft" onClick={() => setSubscription("new")}>+ Add subscription</Button>
      </Card>
      {editing ? (
        <FormSheet
          title={bill ? "Edit bill" : "Add bill"}
          onClose={() => setEditing(null)}
          start={bill ? { name: bill.name, amount: String(bill.amount), due: bill.due_date, repeat: bill.repeat, autopay: bill.autopay ? "yes" : "no" } : { due: today, repeat: "monthly" }}
          fields={[
            { key: "name", label: "Name", required: true },
            { key: "amount", label: "Amount", type: "money", required: true },
            { key: "due", label: bill && bill.repeat !== "none" ? "First due date" : "Due date", type: "date", required: true },
            { key: "repeat", label: "How often", type: "select", options: repeatOptions },
            { key: "autopay", label: "Paid automatically?", type: "select", options: [{ id: "no", label: "No, I pay it myself" }, { id: "yes", label: "Yes, it’s on autopay" }] },
          ]}
          onSave={(values) => update((draft) => {
            const row = draft.bills.find((item) => item.id === bill?.id);
            const next = { name: values.name, amount: Number(values.amount), due_date: values.due, repeat: values.repeat as Bill["repeat"], autopay: values.autopay === "yes", updated_at: nowIso() };
            if (row) Object.assign(row, next);
            else draft.bills.push({ id: uid(), amount_varies: false, paid_dates: [], ...next });
          })}
          onDelete={bill ? () => update((draft) => { draft.bills = draft.bills.filter((row) => row.id !== bill.id); }) : undefined}
          deleteLabel="Delete bill"
        />
      ) : null}
      {subscription ? (
        <FormSheet
          title={sub ? "Edit subscription" : "Add subscription"}
          onClose={() => setSubscription(null)}
          start={sub ? { name: sub.name, amount: String(sub.amount), cycle: sub.cycle } : { cycle: "monthly" }}
          fields={[{ key: "name", label: "Name", required: true }, { key: "amount", label: "Amount", type: "money", required: true }, { key: "cycle", label: "How often", type: "select", options: repeatOptions.filter((item) => item.id !== "none") }]}
          onSave={(values) => update((draft) => {
            const row = draft.subscriptions.find((item) => item.id === sub?.id);
            const next = { name: values.name, amount: Number(values.amount), cycle: values.cycle as Subscription["cycle"], updated_at: nowIso() };
            if (row) Object.assign(row, next);
            else draft.subscriptions.push({ id: uid(), last_charge: today, ...next });
          })}
          onDelete={sub ? () => update((draft) => { draft.subscriptions = draft.subscriptions.filter((row) => row.id !== sub.id); }) : undefined}
          deleteLabel="Delete subscription"
        />
      ) : null}
    </div>
  );
}

export function SavingsScreen() {
  const { data, update } = useLife();
  const hide = data.settings.hide_amounts;
  const { today } = useToday();
  const [editing, setEditing] = useState<SavingsGoal | "new" | null>(null);
  const [adding, setAdding] = useState<SavingsGoal | null>(null);
  const goalOpen = editing === "new" ? null : editing;

  return (
    <div>
      <PageTitle title="Savings goals" />
      <MoneyNav current="/money/savings" />
      {data.savings_goals.length ? <Button className="mb-4 w-full" onClick={() => setEditing("new")}>+ Add goal</Button> : <Empty title="A savings goal can start small ✨ Add the first one whenever you like." action={<Button onClick={() => setEditing("new")}>+ Add now</Button>} />}
      <div className="grid gap-3">
        {data.savings_goals.map((goal) => {
          const left = Math.max(0, goal.target - goal.saved);
          const weeks = goal.target_date && goal.target_date > today ? Math.max(1, Math.ceil(diffDays(today, goal.target_date) / 7)) : null;
          return (
            <Card key={goal.id}>
              <h2 className="font-heading text-xl">{goal.name}</h2>
              <p className="mt-1 text-sm">{formatMoney(goal.saved, hide)} of {formatMoney(goal.target, hide)}</p>
              <div className="mt-2"><Progress value={goal.target ? (goal.saved / goal.target) * 100 : 0} /></div>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {!left ? "Goal reached." : weeks ? `${formatMoney(left / weeks, hide)} a week gets you there by ${formatShort(goal.target_date!)}.` : goal.target_date ? `The date you picked, ${formatShort(goal.target_date)}, has passed. Tap Edit to move it.` : `${formatMoney(left, hide)} to go.`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="soft" aria-label={`Add money to ${goal.name}`} onClick={() => setAdding(goal)}>Add money</Button>
                <Button variant="ghost" aria-label={`Edit ${goal.name}`} onClick={() => setEditing(goal)}>Edit</Button>
              </div>
            </Card>
          );
        })}
      </div>
      {editing ? (
        <FormSheet
          title={goalOpen ? "Edit goal" : "Add savings goal"}
          onClose={() => setEditing(null)}
          start={goalOpen ? { name: goalOpen.name, target: String(goalOpen.target), saved: String(goalOpen.saved), date: goalOpen.target_date ?? "" } : {}}
          fields={[{ key: "name", label: "What it’s for", required: true }, { key: "target", label: "How much you need", type: "money", required: true }, { key: "saved", label: "Saved so far", type: "money", zero: true }, { key: "date", label: "By when (optional)", type: "date" }]}
          onSave={(values) => update((draft) => {
            const row = draft.savings_goals.find((item) => item.id === goalOpen?.id);
            const next = { name: values.name, target: Number(values.target), saved: Number(values.saved || 0), target_date: values.date || null, updated_at: nowIso() };
            if (row) Object.assign(row, next);
            else draft.savings_goals.push({ id: uid(), ...next });
          })}
          onDelete={goalOpen ? () => update((draft) => {
            draft.savings_goals = draft.savings_goals.filter((row) => row.id !== goalOpen.id);
            draft.savings_entries = draft.savings_entries.filter((row) => row.goal_id !== goalOpen.id);
          }) : undefined}
          deleteLabel="Delete goal"
        />
      ) : null}
      {adding ? (
        <FormSheet
          title={`Add money to ${adding.name}`}
          onClose={() => setAdding(null)}
          fields={[{ key: "amount", label: "Amount saved", type: "money", required: true }]}
          onSave={(values) => update((draft) => {
            const row = draft.savings_goals.find((item) => item.id === adding.id);
            if (!row) return;
            row.saved = Math.round((row.saved + Number(values.amount)) * 100) / 100;
            row.updated_at = nowIso();
            draft.savings_entries.push({ id: uid(), goal_id: row.id, amount: Number(values.amount), date: today, note: "", updated_at: nowIso() });
          })}
        />
      ) : null}
    </div>
  );
}

export function DebtScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const hide = data.settings.hide_amounts;
  const [order, setOrder] = useState<"balance" | "rate">("balance");
  const [editing, setEditing] = useState<Debt | "new" | null>(null);
  const [paying, setPaying] = useState<Debt | null>(null);
  const debts = [...data.debts].sort((a, b) => order === "balance" ? a.current_balance - b.current_balance : (b.apr ?? 0) - (a.apr ?? 0));
  const total = data.debts.reduce((sum, debt) => sum + debt.current_balance, 0);
  const starting = data.debts.reduce((sum, debt) => sum + debt.starting_balance, 0);
  const paidTotal = Math.max(0, starting - total);
  const open = editing === "new" ? null : editing;

  return (
    <div>
      <PageTitle title="Debt tracker" subtitle={data.debts.length ? `Total owed ${formatMoney(total, hide)}` : undefined} />
      <MoneyNav current="/money/debt" />
      {data.debts.length ? (
        <>
          <Card className="mb-3">
            <h2 className="font-heading text-xl">Payoff progress</h2>
            <p className="mt-2 text-sm">{formatMoney(paidTotal, hide)} paid of the {formatMoney(starting, hide)} you started with.</p>
            <div className="mt-2"><Progress value={starting ? (paidTotal / starting) * 100 : 0} /></div>
          </Card>
          <Button className="mb-4 w-full" onClick={() => setEditing("new")}>+ Add debt</Button>
          {data.debts.length > 1 ? <Tabs value={order} onChange={(id) => setOrder(id as "balance" | "rate")} items={[{ id: "balance", label: "Smallest first" }, { id: "rate", label: "Highest interest first" }]} /> : null}
        </>
      ) : <Empty title="If you want to track a payoff, this page is ready ✨ Add a balance when it helps." action={<Button onClick={() => setEditing("new")}>+ Add now</Button>} />}
      <div className="grid gap-3">
        {debts.map((debt) => {
          const paid = debt.starting_balance ? ((debt.starting_balance - debt.current_balance) / debt.starting_balance) * 100 : 0;
          const months = debt.minimum_payment > 0 && debt.current_balance > 0 ? Math.ceil(debt.current_balance / debt.minimum_payment) : null;
          const payments = data.debt_payments.filter((item) => item.debt_id === debt.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
          return (
            <Card key={debt.id}>
              <h2 className="font-heading text-xl">{debt.creditor}</h2>
              <p className="mt-1 text-sm">{debt.current_balance > 0 ? `${formatMoney(debt.current_balance, hide)} left` : "Paid off"}{debt.minimum_payment ? ` · ${formatMoney(debt.minimum_payment, hide)} minimum, due on day ${debt.due_day}` : ""}</p>
              <p className="text-sm text-[var(--muted)]">{Math.max(0, Math.round(paid))}% paid off{months ? ` · about ${months} month${months === 1 ? "" : "s"} at the minimum, before interest` : ""}{debt.apr == null ? "" : ` · ${debt.apr}% interest`}</p>
              <div className="mt-2"><Progress value={paid} /></div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="soft" aria-label={`Log a payment to ${debt.creditor}`} onClick={() => setPaying(debt)}>Log payment</Button>
                <Button variant="ghost" aria-label={`Edit ${debt.creditor}`} onClick={() => setEditing(debt)}>Edit</Button>
              </div>
              {payments.length ? <div className="mt-3 text-sm text-[var(--muted)]">{payments.map((item) => <p key={item.id}>{formatShort(item.date)} · {formatMoney(item.amount, hide)} paid</p>)}</div> : null}
            </Card>
          );
        })}
      </div>
      {editing ? (
        <FormSheet
          title={open ? "Edit debt" : "Add debt"}
          onClose={() => setEditing(null)}
          start={open ? { creditor: open.creditor, balance: String(open.current_balance), minimum: String(open.minimum_payment), apr: open.apr == null ? "" : String(open.apr), day: String(open.due_day) } : { day: "1" }}
          fields={[
            { key: "creditor", label: "Who is owed", required: true },
            { key: "balance", label: "How much is left", type: "money", required: true, zero: true },
            { key: "minimum", label: "Minimum payment (optional)", type: "money", zero: true },
            { key: "apr", label: "Interest rate % (optional)", type: "number", max: 100 },
            { key: "day", label: "Day of the month it’s due", type: "number", min: 1, max: 31 },
          ]}
          onSave={(values) => update((draft) => {
            const row = draft.debts.find((item) => item.id === open?.id);
            const balance = Number(values.balance);
            const next = { creditor: values.creditor, current_balance: balance, minimum_payment: Number(values.minimum || 0), apr: values.apr ? Number(values.apr) : null, due_day: Math.round(Number(values.day || 1)), updated_at: nowIso() };
            if (row) Object.assign(row, next, { starting_balance: Math.max(row.starting_balance, balance) });
            else draft.debts.push({ id: uid(), starting_balance: balance, ...next });
          })}
          onDelete={open ? () => update((draft) => {
            draft.debts = draft.debts.filter((row) => row.id !== open.id);
            draft.debt_payments = draft.debt_payments.filter((row) => row.debt_id !== open.id);
          }) : undefined}
          deleteLabel="Delete debt"
        />
      ) : null}
      {paying ? (
        <FormSheet
          title={`Payment to ${paying.creditor}`}
          onClose={() => setPaying(null)}
          fields={[{ key: "amount", label: "Amount paid", type: "money", required: true }]}
          onSave={(values) => {
            const amount = Number(values.amount);
            if (amount > paying.current_balance) return `That is more than the ${formatMoney(paying.current_balance)} left.`;
            update((draft) => {
              const row = draft.debts.find((item) => item.id === paying.id);
              if (!row) return;
              row.current_balance = Math.round((row.current_balance - amount) * 100) / 100;
              row.updated_at = nowIso();
              draft.debt_payments.push({ id: uid(), debt_id: row.id, amount, date: today, updated_at: nowIso() });
            });
          }}
        />
      ) : null}
    </div>
  );
}

export function TransactionsScreen() {
  const { data, update } = useLife();
  const hide = data.settings.hide_amounts;
  const [filter, setFilter] = useState("");
  const [preview, setPreview] = useState<{ headers: string[]; rows: Record<string, string>[]; mapping: CsvMapping; file: string } | null>(null);
  const [message, setMessage] = useState("");

  async function onFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".csv")) return setMessage("Use a CSV file.");
    if (file.size > 2_000_000) return setMessage("That file is too large. Use a file under 2 MB.");
    const text = await file.text();
    const parsed = parseCsv(text);
    if (!parsed.headers.length) return setMessage("That file could not be read. Download it from your bank again and retry.");
    setPreview({ ...parsed, mapping: guessMapping(parsed.headers), file: file.name });
  }

  function commitImport() {
    if (!preview) return;
    const mapped = mapRows(preview.rows, preview.mapping);
    update((draft) => {
      const result = dedupeImport(mapped.parsed, draft.transactions, draft.category_rules, draft.accounts[0]?.id ?? null);
      for (const row of result.added) draft.transactions.unshift({ ...row, id: uid(), updated_at: nowIso() });
      draft.imports.unshift({ id: uid(), file_name: preview.file, imported_at: nowIso(), rows_added: result.added.length, rows_skipped: result.skipped, updated_at: nowIso() });
      const csv = draft.connections.find((item) => item.provider === "csv");
      if (csv) { csv.status = "connected"; csv.last_sync = nowIso(); csv.detail = `${result.added.length} added`; }
      setMessage(`${result.added.length} imported. ${result.skipped} already imported.`);
    });
    setPreview(null);
  }

  const [shown, setShown] = useState(30);
  const rows = data.transactions.filter((tx) => `${tx.description} ${tx.category}`.toLowerCase().includes(filter.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <PageTitle title="Transactions" subtitle="Everything you spent and earned." />
      <MoneyNav current="/money/transactions" />
      {message ? <p className="mb-3 text-sm font-semibold" role="status">{message}</p> : null}
      {preview ? (
        <Card className="mb-4 grid gap-2">
          <h2 className="font-heading text-xl">Does this look right?</h2>
          <p className="text-sm">Pick which column in your file holds each thing.</p>
          {(["date", "description", "amount"] as const).map((key) => (
            <Field key={key} label={{ date: "Date", description: "Description", amount: "Amount" }[key]}>
              <select className={inputClass} value={preview.mapping[key] ?? ""} onChange={(e) => setPreview({ ...preview, mapping: { ...preview.mapping, [key]: e.target.value } })}>
                <option value="">Choose</option>
                {preview.headers.map((header) => <option key={header}>{header}</option>)}
              </select>
            </Field>
          ))}
          {preview.rows[0] ? <p className="text-sm text-[var(--muted)]">First row: {(["date", "description", "amount"] as const).map((key) => preview.rows[0][preview.mapping[key] ?? ""]).filter(Boolean).join(" · ")}</p> : <p className="text-sm">This file has no rows.</p>}
          <div className="flex gap-2"><Button disabled={!preview.rows.length || !preview.mapping.date || !preview.mapping.description || !preview.mapping.amount} onClick={commitImport}>Import</Button><Button variant="ghost" onClick={() => setPreview(null)}>Cancel</Button></div>
        </Card>
      ) : null}
      {data.transactions.length ? <input className={`${inputClass} mb-3`} type="search" aria-label="Search transactions" placeholder="Search" value={filter} onChange={(e) => setFilter(e.target.value)} /> : null}
      {data.transactions.length && !rows.length ? <p className="mb-3 text-sm">Nothing matches “{filter}”.</p> : null}
      {!data.transactions.length ? <Empty title="Transactions will gather here ✨ Import a statement when you have one." action={<Button onClick={() => document.querySelector<HTMLInputElement>('input[type="file"]')?.click()}>+ Add now</Button>} /> : null}
      <div className="grid gap-2">
        {rows.slice(0, shown).map((tx) => (
          <Card key={tx.id} className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">{tx.description}</p>
              <p className="text-xs text-[var(--muted)]">{formatShort(tx.date)}{tx.pending ? " · Pending" : ""}</p>
            </div>
            <div className="text-right">
              <p className="text-sm">{formatMoney(tx.amount, hide)}</p>
              <select aria-label={`Category for ${tx.description}`} className="mt-1 min-h-11 max-w-40 rounded-xl border border-[var(--line)] bg-[var(--page)] px-2 py-1 text-xs" value={tx.category} onChange={(e) => update((draft) => {
                const item = draft.transactions.find((row) => row.id === tx.id);
                if (item) item.category = e.target.value;
              })}>
                {data.categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
          </Card>
        ))}
      </div>
      {rows.length > shown ? <Button className="mt-3 w-full" variant="soft" onClick={() => setShown(shown + 60)}>Show older</Button> : null}
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Bring in a bank file</h2>
        <p className="mb-3 mt-1 text-sm text-[var(--muted)]">Download your statement from your bank as a CSV file, then choose it here. Anything already in Life HQ is skipped.</p>
        <Field label="Import CSV"><input className={inputClass} type="file" accept=".csv,text/csv" onChange={(e) => { const file = e.target.files?.[0]; if (file) void onFile(file); e.target.value = ""; }} /></Field>
        {data.imports.slice(0, 5).map((item) => <p key={item.id} className="mt-2 text-sm text-[var(--muted)]">{item.file_name}: {item.rows_added} added, {item.rows_skipped} skipped</p>)}
      </Card>
    </div>
  );
}

export function AlertsScreen() {
  const { data, update } = useLife();
  const [editing, setEditing] = useState(false);
  const rules = data.alert_rules;
  const open = data.alerts.filter((alert) => !alert.dismissed_at);
  return (
    <div>
      <PageTitle title="Alerts" />
      <MoneyNav current="/money/alerts" />
      {!open.length ? <Empty title="All quiet for now ✨ Alerts will show up here only when something needs a look." /> : open.map((alert) => (
        <Card key={alert.id} className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm">{alert.message}</p>
          <Button variant="ghost" aria-label={`Dismiss: ${alert.message}`} onClick={() => update((draft) => { const item = draft.alerts.find((row) => row.id === alert.id); if (item) item.dismissed_at = nowIso(); })}>Dismiss</Button>
        </Card>
      ))}
      <Card className="mt-4">
        <h2 className="font-heading text-xl">When to alert me</h2>
        <p className="mt-2 text-sm">Checking drops under {formatMoney(rules.checking_floor)}.</p>
        <p className="mt-1 text-sm">One purchase is {formatMoney(rules.purchase_over)} or more.</p>
        <p className="mt-1 text-sm">A bill due within {rules.bill_days} days may not be covered.</p>
        <Button className="mt-3" variant="soft" onClick={() => setEditing(true)}>Change</Button>
      </Card>
      {editing ? (
        <FormSheet
          title="When to alert me"
          onClose={() => setEditing(false)}
          start={{ floor: String(rules.checking_floor), purchase: String(rules.purchase_over), days: String(rules.bill_days) }}
          fields={[{ key: "floor", label: "Checking drops under", type: "money", zero: true, required: true }, { key: "purchase", label: "One purchase of at least", type: "money", required: true }, { key: "days", label: "Days before a bill is due", type: "number", max: 60, required: true }]}
          onSave={(values) => update((draft) => { Object.assign(draft.alert_rules, { checking_floor: Number(values.floor), purchase_over: Number(values.purchase), bill_days: Math.round(Number(values.days)) }); })}
        />
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { addDays, formatShort } from "@/lib/dates";
import { useToday } from "@/lib/clock";
import { dedupeImport, guessMapping, mapRows, parseCsv, type CsvMapping } from "@/lib/csv";
import { nowIso, uid } from "@/lib/ids";
import { bankDataStale, formatMoney, latestBankDate, nextPayday, safeToSpend, spentInRange } from "@/lib/money";
import { useLife } from "@/lib/store";
import { Button, Card, Empty, Field, ListRow, Modal, PageTitle, Progress, Tabs, inputClass } from "../ui";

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
  return (
    <div className="seg-tabs mb-4">
      {LINKS.map((item) => (
        <Link key={item.id} href={item.id} className={`seg-tab ${current === item.id ? "active" : ""}`}>{item.label}</Link>
      ))}
    </div>
  );
}

export function MoneyOverviewScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const hide = data.settings.hide_amounts;
  const spend = safeToSpend(data, today);
  const payday = nextPayday(data.settings, today);
  const asOf = latestBankDate(data.accounts);
  const [showFormula, setShowFormula] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string; balance: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [accountName, setAccountName] = useState("");
  const weekSpent = data.budgets.length ? spentInRange(data.transactions, data.budgets[0].period_start, data.budgets[0].period_end) : 0;
  const weekBudget = data.budgets.reduce((sum, line) => sum + line.amount, 0);

  if (!data.accounts.length) {
    return (
      <div>
        <PageTitle title="Money" />
        <MoneyNav current="/money" />
        <Empty title="Your money space is ready ✨ Add an account or import a statement to see what is safe to spend." action={<div className="flex flex-wrap justify-center gap-2"><Link href="/money/transactions"><Button>+ Add now</Button></Link><Button variant="ghost" onClick={() => update((draft) => { draft.settings.payday_cadence = "biweekly"; draft.settings.payday_weekday = 5; })}>Set up payday</Button></div>} />
      </div>
    );
  }

  const checking = data.accounts.find((account) => account.type === "checking");
  const weekBills = data.bills.filter((bill) => bill.due_date >= today && bill.due_date <= addDays(today, 7));
  const weekBillTotal = weekBills.reduce((sum, bill) => sum + bill.amount, 0);
  const fund = data.savings_goals[0];
  const recent = [...data.transactions].filter((tx) => tx.amount < 0).sort((a, b) => b.date.localeCompare(a.date))[0];
  const left = Math.max(0, weekBudget - weekSpent);

  return (
    <div className="hub-money page-enter grid gap-3">
      <PageTitle kicker={asOf ? `Updated ${formatShort(asOf)}` : "Money"} title="Money" action={<Link href="/money/transactions" className="icon-btn" aria-label="Import">+</Link>} />
      <MoneyNav current="/money" />
      {bankDataStale(data.accounts, today) ? <p className="text-sm">Bank data may be out of date.</p> : null}
      <section className="money-hero">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold tracking-[0.12em]">SAFE TO SPEND TODAY</p>
          <button className="hero-pill" onClick={() => setShowFormula(!showFormula)}>{payday ? `Payday ${formatShort(payday)}` : "How this is calculated"}</button>
        </div>
        {spend.amount == null ? <p className="mt-3">Balance only until payday is set: {formatMoney(spend.checking, hide)}. <button className="underline" onClick={() => update((draft) => { draft.settings.payday_cadence = "biweekly"; draft.settings.payday_weekday = 5; draft.settings.payday_anchor = today; })}>Set your payday</button></p>
          : spend.overBy ? <p className="amt">$0, over plan by {formatMoney(spend.overBy, hide)}</p>
          : <div className="money-amt-row"><p className="amt">{formatMoney(spend.amount, hide)}</p>{checking ? <p className="text-sm font-semibold">Checking {formatMoney(checking.balance, hide)}</p> : null}</div>}
        <p className="text-sm">After {formatMoney(spend.bills, hide)} bills, {formatMoney(spend.savings, hide)} savings & {formatMoney(spend.buffer, hide)} buffer</p>
        <div className="bar-track mt-3"><div className="bar-fill" style={{ width: `${Math.min(100, Math.max(8, ((spend.amount ?? 0) / Math.max(1, spend.checking)) * 100))}%` }} /></div>
        {showFormula ? <p className="mt-3 text-sm">{spend.formula}. Checking {formatMoney(spend.checking, hide)}, bills {formatMoney(spend.bills, hide)}, savings {formatMoney(spend.savings, hide)}, debt minimums {formatMoney(spend.debtMins, hide)}, buffer {formatMoney(spend.buffer, hide)}, days {spend.days ?? "—"}.</p> : null}
      </section>
      <section className="stat-card">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl">Weekly budget</h2>
          <span className="mini-badge sage">{formatMoney(left, hide)} left</span>
        </div>
        {data.budgets.slice(0, 3).map((line, index) => {
          const used = spentInRange(data.transactions, line.period_start, line.period_end, line.category);
          const tone = ["", "coral", "orchid", "sage", "gold"][index % 5];
          return (
            <div key={line.id} className="budget-line">
              <div className="row"><span>{line.category}</span><span>{formatMoney(used, hide)} / {formatMoney(line.amount, hide)}</span></div>
              <div className="bar-track"><div className={`bar-fill ${tone}`} style={{ width: `${Math.min(100, line.amount ? (used / line.amount) * 100 : 0)}%` }} /></div>
            </div>
          );
        })}
        {data.budgets.length > 3 ? <Link href="/money/budget" className="mt-3 inline-block text-sm font-semibold text-[var(--brand-deep)]">All categories</Link> : null}
      </section>
      <div className="stat-pair">
        <section className="stat-card">
          <p className="k">Bills (7d)</p>
          <p className="v">{formatMoney(weekBillTotal, hide)}</p>
          {weekBills.slice(0, 2).map((bill) => <p key={bill.id} className="text-xs text-[var(--ink-muted)]">{bill.name} · {formatShort(bill.due_date)}</p>)}
        </section>
        <section className="stat-card">
          <p className="k">{fund?.name ?? "Savings"}</p>
          <p className="v">{fund ? formatMoney(fund.saved, hide) : "—"}</p>
          <p className="text-xs text-[var(--ink-muted)]">{fund ? `of ${formatMoney(fund.target, hide)}` : "Add a savings goal"}</p>
          {fund ? <div className="mt-2"><Progress value={fund.target ? (fund.saved / fund.target) * 100 : 0} /></div> : null}
        </section>
      </div>
      {recent ? (
        <div className="spend-row">
          <span className="icon-chip">$</span>
          <span><span className="block text-sm font-semibold">{recent.description}</span><span className="block text-xs text-[var(--ink-muted)]">{recent.category} · {formatShort(recent.date)}</span></span>
          <span className="text-sm font-semibold">{formatMoney(recent.amount, hide)}</span>
        </div>
      ) : null}
      <Card>
        <h2 className="font-heading text-xl">Accounts</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Tap a balance to update what you last saw elsewhere.</p>
        <div className="mt-3 grid gap-2">
          {data.accounts.map((account) => (
            <ListRow
              key={account.id}
              title={account.name}
              meta={account.institution || account.type}
              trailing={<span className="text-sm font-medium">{formatMoney(account.balance, hide)}</span>}
              onClick={() => setEditing({ id: account.id, name: account.name, balance: String(account.balance) })}
            />
          ))}
        </div>
        <Button className="mt-3" variant="soft" onClick={() => setAdding(true)}>Add account</Button>
      </Card>
      <Modal title={editing ? `Update ${editing.name}` : "Update balance"} open={Boolean(editing)} onClose={() => setEditing(null)}>
        <div className="grid gap-3">
          <Field label="Balance you last saw">
            <input className={inputClass} inputMode="decimal" value={editing?.balance ?? ""} onChange={(event) => setEditing((current) => current ? { ...current, balance: event.target.value } : current)} />
          </Field>
          <Button onClick={() => {
            if (!editing || editing.balance === "") return;
            update((draft) => {
              const row = draft.accounts.find((item) => item.id === editing.id);
              if (!row) return;
              row.balance = Number(editing.balance);
              row.as_of = today;
              row.updated_at = nowIso();
            });
            setEditing(null);
          }}>Save balance</Button>
        </div>
      </Modal>
      <Modal title="Add account" open={adding} onClose={() => setAdding(false)}>
        <div className="grid gap-3">
          <Field label="Account name"><input className={inputClass} value={accountName} onChange={(event) => setAccountName(event.target.value)} /></Field>
          <Button onClick={() => {
            if (!accountName.trim()) return;
            update((draft) => draft.accounts.push({ id: uid(), name: accountName.trim(), type: "checking", balance: 0, as_of: today, institution: "", plaid_item_id: null, plaid_account_id: null, updated_at: nowIso() }));
            setAccountName("");
            setAdding(false);
          }}>Save account</Button>
        </div>
      </Modal>
    </div>
  );
}

export function BudgetScreen() {
  const { data, update } = useLife();
  const hide = data.settings.hide_amounts;
  const { today } = useToday();
  if (!data.budgets.length) {
    return (
      <div>
        <PageTitle title="Weekly budget" />
        <MoneyNav current="/money/budget" />
        <Empty title="Your weekly budget is ready to start ✨ Create the lines and fill in what feels right." action={<Button onClick={() => update((draft) => {
          draft.categories.forEach((category) => {
            if (category === "Income" || category === "Transfer") return;
            draft.budgets.push({ id: uid(), period_start: today, period_end: addDays(today, 6), category, amount: 0, updated_at: nowIso() });
          });
        })}>+ Add now</Button>} />
      </div>
    );
  }
  const start = data.budgets[0].period_start;
  const end = data.budgets[0].period_end;
  const uncategorized = data.transactions.filter((tx) => !tx.category || tx.category === "Other");
  return (
    <div>
      <PageTitle title="Weekly budget" subtitle={`${start} to ${end}`} />
      <MoneyNav current="/money/budget" />
      <div className="grid gap-3">
        {data.budgets.map((line) => {
          const spent = spentInRange(data.transactions, line.period_start, line.period_end, line.category);
          return (
            <Card key={line.id}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{line.category}</p>
                <input className="w-24 rounded-xl border border-[var(--line)] bg-[var(--page)] px-2 py-1 text-sm" type="number" value={line.amount} onChange={(e) => update((draft) => {
                  const item = draft.budgets.find((row) => row.id === line.id);
                  if (item) item.amount = Number(e.target.value);
                })} />
              </div>
              <p className="mt-1 text-sm text-[var(--muted)]">{formatMoney(spent, hide)} spent · {formatMoney(Math.max(0, line.amount - spent), hide)} left</p>
              <div className="mt-2"><Progress value={line.amount ? (spent / line.amount) * 100 : 0} /></div>
            </Card>
          );
        })}
      </div>
      {uncategorized.length ? <p className="mt-4 text-sm">Needs category: {uncategorized.length} transactions.</p> : null}
      <Card className="mt-4 grid gap-2">
        <h2 className="font-heading text-xl">Categories</h2>
        {data.categories.map((category) => <p key={category} className="text-sm">{category}</p>)}
        <Button variant="soft" onClick={() => {
          const name = prompt("Category name");
          if (!name?.trim()) return;
          update((draft) => { if (!draft.categories.includes(name.trim())) draft.categories.push(name.trim()); });
        }}>Add category</Button>
      </Card>
    </div>
  );
}

export function BillsScreen() {
  const { data, update } = useLife();
  const hide = data.settings.hide_amounts;
  const { today } = useToday();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState(today);
  const soon = data.bills.filter((bill) => bill.due_date <= addDays(today, 14));
  const later = data.bills.filter((bill) => bill.due_date > addDays(today, 14));

  function addBill() {
    if (!name.trim() || !amount) return;
    if (data.bills.some((bill) => bill.name.toLowerCase() === name.trim().toLowerCase() && bill.due_date === due) && !confirm("A similar bill already exists. Save anyway?")) return;
    update((draft) => draft.bills.push({ id: uid(), name: name.trim(), amount: Number(amount), amount_varies: false, due_date: due, repeat: "monthly", autopay: false, paid_dates: [], updated_at: nowIso() }));
    setName(""); setAmount("");
  }

  return (
    <div>
      <PageTitle title="Bills & subscriptions" />
      <MoneyNav current="/money/bills" />
      <Card className="mb-4 grid gap-2 md:grid-cols-4">
        <Field label="Name"><input id="bill-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Amount"><input className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Due"><input className={inputClass} type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        <div className="flex items-end"><Button onClick={addBill}>Add bill</Button></div>
      </Card>
      {!data.bills.length ? <Empty title="Bills can live here ✨ Add the first one and due dates will stay in view." action={<Button onClick={() => document.getElementById("bill-name")?.focus()}>+ Add now</Button>} /> : null}
      <BillList title="Due in 14 days" bills={soon} hide={hide} />
      <BillList title="Later" bills={later} hide={hide} />
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Subscriptions</h2>
        {data.subscriptions.map((item) => (
          <div key={item.id} className="mt-2 flex justify-between text-sm">
            <span>{item.name} · {item.cycle}</span>
            <span>{formatMoney(item.amount, hide)}</span>
          </div>
        ))}
        <Button className="mt-3" variant="soft" onClick={() => {
          const sub = prompt("Subscription name");
          if (!sub) return;
          update((draft) => draft.subscriptions.push({ id: uid(), name: sub, amount: 0, cycle: "monthly", last_charge: today, updated_at: nowIso() }));
        }}>Add subscription</Button>
      </Card>
    </div>
  );
}

function BillList({ title, bills, hide }: { title: string; bills: { id: string; name: string; amount: number; due_date: string; autopay: boolean; paid_dates: string[]; amount_varies: boolean }[]; hide: boolean }) {
  const { update } = useLife();
  if (!bills.length) return null;
  return (
    <Card className="mb-3">
      <h2 className="font-heading text-xl">{title}</h2>
      {bills.map((bill) => (
        <div key={bill.id} className="mt-3 flex items-center justify-between gap-2 text-sm">
          <span>{bill.name} · {bill.amount_varies ? "about " : ""}{formatMoney(bill.amount, hide)} · {bill.due_date}{bill.autopay ? " · autopay" : ""}{bill.paid_dates.includes(bill.due_date) ? " · paid" : " · unpaid"}</span>
          <div className="flex gap-2">
            <button className="text-[var(--brand)]" onClick={() => update((draft) => {
              const item = draft.bills.find((row) => row.id === bill.id);
              if (item && !item.paid_dates.includes(item.due_date)) item.paid_dates.push(item.due_date);
            })}>Mark paid</button>
            <button className="text-[var(--brand)]" onClick={() => update((draft) => { draft.bills = draft.bills.filter((row) => row.id !== bill.id); })}>Delete</button>
          </div>
        </div>
      ))}
    </Card>
  );
}

export function SavingsScreen() {
  const { data, update } = useLife();
  const hide = data.settings.hide_amounts;
  const { today } = useToday();
  return (
    <div>
      <PageTitle title="Savings goals" action={<Button onClick={() => {
        const name = prompt("Goal name");
        if (!name) return;
        update((draft) => draft.savings_goals.push({ id: uid(), name, target: 1000, saved: 0, target_date: null, updated_at: nowIso() }));
      }}>Add goal</Button>} />
      <MoneyNav current="/money/savings" />
      {!data.savings_goals.length ? <Empty title="A savings goal can start small ✨ Add the first one whenever you like." action={<Button onClick={() => {
        const name = prompt("Goal name");
        if (!name) return;
        update((draft) => draft.savings_goals.push({ id: uid(), name, target: 1000, saved: 0, target_date: null, updated_at: nowIso() }));
      }}>+ Add now</Button>} /> : null}
      <div className="grid gap-3">
        {data.savings_goals.map((goal) => {
          const pct = goal.target ? (goal.saved / goal.target) * 100 : 0;
          const paydaysLeft = 8;
          return (
            <Card key={goal.id}>
              <h2 className="font-heading text-xl">{goal.name}</h2>
              <p className="mt-1 text-sm">{formatMoney(goal.saved, hide)} of {formatMoney(goal.target, hide)}</p>
              <div className="mt-2"><Progress value={pct} /></div>
              {goal.saved >= goal.target ? <p className="mt-2 text-sm">Goal reached.</p> : <p className="mt-2 text-sm text-[var(--muted)]">Suggested per payday: {formatMoney(Math.max(0, goal.target - goal.saved) / paydaysLeft, hide)}</p>}
              {goal.target_date && goal.target_date < today ? <p className="text-sm">Past target date. You can extend it.</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="soft" onClick={() => {
                  const amount = Number(prompt("Amount saved") ?? "0");
                  if (!amount) return;
                  update((draft) => {
                    const item = draft.savings_goals.find((row) => row.id === goal.id);
                    if (!item) return;
                    item.saved += amount;
                    draft.savings_entries.push({ id: uid(), goal_id: goal.id, amount, date: today, note: "", updated_at: nowIso() });
                  });
                }}>Log transfer</Button>
                <Button variant="ghost" onClick={() => update((draft) => {
                  draft.savings_goals = draft.savings_goals.filter((row) => row.id !== goal.id);
                  draft.savings_entries = draft.savings_entries.filter((row) => row.goal_id !== goal.id);
                })}>Delete</Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function DebtScreen() {
  const { data, update } = useLife();
  const { today } = useToday();
  const hide = data.settings.hide_amounts;
  const [order, setOrder] = useState<"balance" | "rate">("balance");
  const [creditor, setCreditor] = useState("");
  const [payment, setPayment] = useState<Record<string, string>>({});
  const debts = [...data.debts].sort((a, b) => order === "balance" ? a.current_balance - b.current_balance : (b.apr ?? 0) - (a.apr ?? 0));
  const total = data.debts.reduce((sum, debt) => sum + debt.current_balance, 0);
  const starting = data.debts.reduce((sum, debt) => sum + debt.starting_balance, 0);
  const paidTotal = Math.max(0, starting - total);
  return (
    <div>
      <PageTitle title="Debt tracker" subtitle={`Total owed ${formatMoney(total, hide)}`} />
      <MoneyNav current="/money/debt" />
      <Card className="mb-4">
        <h2 className="font-heading text-xl">Payoff progress</h2>
        <p className="mt-2 text-sm">{formatMoney(paidTotal, hide)} paid of {formatMoney(starting, hide)} started.</p>
        <div className="mt-2"><Progress value={starting ? (paidTotal / starting) * 100 : 0} /></div>
      </Card>
      <Card className="mb-4 grid gap-2 md:grid-cols-[1fr_auto]">
        <Field label="Who is owed"><input id="debt-creditor" className={inputClass} value={creditor} onChange={(event) => setCreditor(event.target.value)} /></Field>
        <Button className="self-end" onClick={() => {
          if (!creditor.trim()) return;
          update((draft) => draft.debts.push({ id: uid(), creditor: creditor.trim(), starting_balance: 0, current_balance: 0, apr: null, minimum_payment: 0, due_day: 1, updated_at: nowIso() }));
          setCreditor("");
        }}>Add debt</Button>
      </Card>
      <Tabs value={order} onChange={(id) => setOrder(id as "balance" | "rate")} items={[{ id: "balance", label: "Smallest balance" }, { id: "rate", label: "Highest rate" }]} />
      {!data.debts.length ? <Empty title="If you want to track a payoff, this page is ready ✨ Add a balance when it helps." action={<Button onClick={() => document.getElementById("debt-creditor")?.focus()}>+ Add now</Button>} /> : null}
      <div className="grid gap-3">
        {debts.map((debt) => {
          const paid = debt.starting_balance ? ((debt.starting_balance - debt.current_balance) / debt.starting_balance) * 100 : 0;
          const months = debt.minimum_payment > 0 ? Math.ceil(debt.current_balance / debt.minimum_payment) : null;
          return (
            <Card key={debt.id}>
              <h2 className="font-heading text-xl">{debt.creditor}</h2>
              <p className="text-sm">{formatMoney(debt.current_balance, hide)} left · minimum {formatMoney(debt.minimum_payment, hide)} · due day {debt.due_day}</p>
              <p className="text-sm text-[var(--muted)]">{Math.round(paid)}% paid down{months ? ` · about ${months} months at the minimum` : ""}{debt.apr == null ? "" : ` · ${debt.apr}% APR`}</p>
              <div className="mt-2"><Progress value={paid} /></div>
              <div className="mt-3 grid gap-2 md:grid-cols-4">
                <input aria-label={`${debt.creditor} balance`} className={inputClass} type="number" defaultValue={debt.current_balance} onBlur={(e) => update((draft) => { const item = draft.debts.find((row) => row.id === debt.id); if (item) { if (!item.starting_balance) item.starting_balance = Number(e.target.value); item.current_balance = Number(e.target.value); } })} />
                <input aria-label={`${debt.creditor} APR`} className={inputClass} type="number" placeholder="APR" defaultValue={debt.apr ?? ""} onBlur={(e) => update((draft) => { const item = draft.debts.find((row) => row.id === debt.id); if (item) item.apr = e.target.value ? Number(e.target.value) : null; })} />
                <input aria-label={`${debt.creditor} minimum`} className={inputClass} type="number" placeholder="Minimum" defaultValue={debt.minimum_payment} onBlur={(e) => update((draft) => { const item = draft.debts.find((row) => row.id === debt.id); if (item) item.minimum_payment = Number(e.target.value); })} />
                <input aria-label={`${debt.creditor} due day`} className={inputClass} type="number" placeholder="Due day" defaultValue={debt.due_day} onBlur={(e) => update((draft) => { const item = draft.debts.find((row) => row.id === debt.id); if (item) item.due_day = Number(e.target.value); })} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <input aria-label={`${debt.creditor} payment`} className={inputClass} type="number" placeholder="Payment" value={payment[debt.id] ?? ""} onChange={(event) => setPayment({ ...payment, [debt.id]: event.target.value })} />
                <Button variant="soft" onClick={() => {
                  const amount = Number(payment[debt.id] ?? "0");
                  if (!amount) return;
                  if (amount > debt.current_balance && !confirm("This payment is larger than the balance. Continue?")) return;
                  update((draft) => {
                    const item = draft.debts.find((row) => row.id === debt.id);
                    if (!item) return;
                    item.current_balance = Math.max(0, item.current_balance - amount);
                    draft.debt_payments.push({ id: uid(), debt_id: debt.id, amount, date: today, updated_at: nowIso() });
                  });
                  setPayment({ ...payment, [debt.id]: "" });
                }}>Log payment</Button>
                <Button variant="ghost" onClick={() => update((draft) => {
                  draft.debts = draft.debts.filter((row) => row.id !== debt.id);
                  draft.debt_payments = draft.debt_payments.filter((row) => row.debt_id !== debt.id);
                })}>Delete</Button>
              </div>
              <div className="mt-2 text-sm text-[var(--muted)]">
                {data.debt_payments.filter((item) => item.debt_id === debt.id).map((item) => <p key={item.id}>{item.date}: {formatMoney(item.amount, hide)}</p>)}
              </div>
            </Card>
          );
        })}
      </div>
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
    if (!parsed.headers.length) return setMessage("That file could not be read.");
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

  const rows = data.transactions.filter((tx) => `${tx.description} ${tx.category}`.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div>
      <PageTitle title="Transactions" subtitle="CSV import is the free base. Plaid can be added later." />
      <MoneyNav current="/money/transactions" />
      <Card className="mb-4">
        <Field label="Import CSV"><input className={inputClass} type="file" accept=".csv,text/csv" onChange={(e) => { const file = e.target.files?.[0]; if (file) void onFile(file); }} /></Field>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        <p className="mt-2 text-sm text-[var(--muted)]">Plaid Trial: not connected. Assistant sync uses the private import endpoint after setup.</p>
      </Card>
      {preview ? (
        <Card className="mb-4 grid gap-2">
          <h2 className="font-heading text-xl">Confirm columns</h2>
          {(["date", "description", "amount"] as const).map((key) => (
            <Field key={key} label={key}>
              <select className={inputClass} value={preview.mapping[key] ?? ""} onChange={(e) => setPreview({ ...preview, mapping: { ...preview.mapping, [key]: e.target.value } })}>
                <option value="">Choose</option>
                {preview.headers.map((header) => <option key={header}>{header}</option>)}
              </select>
            </Field>
          ))}
          <p className="text-sm text-[var(--muted)]">Sample: {preview.rows[0] ? JSON.stringify(preview.rows[0]) : "No rows"}</p>
          <Button onClick={commitImport}>Import</Button>
        </Card>
      ) : null}
      <input className={`${inputClass} mb-3`} placeholder="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} />
      {!rows.length ? <Empty title="Transactions will gather here ✨ Import a statement when you have one." action={<Button onClick={() => document.querySelector<HTMLInputElement>('input[type="file"]')?.click()}>+ Add now</Button>} /> : null}
      <div className="grid gap-2">
        {rows.map((tx) => (
          <Card key={tx.id} className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">{tx.description}</p>
              <p className="text-xs text-[var(--muted)]">{tx.date} · {tx.pending ? "Pending" : "Posted"}</p>
            </div>
            <div className="text-right">
              <p className="text-sm">{formatMoney(tx.amount, hide)}</p>
              <select className="mt-1 rounded-xl border border-[var(--line)] bg-[var(--page)] px-2 py-1 text-xs" value={tx.category} onChange={(e) => update((draft) => {
                const item = draft.transactions.find((row) => row.id === tx.id);
                if (item) item.category = e.target.value;
              })}>
                {data.categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </div>
          </Card>
        ))}
      </div>
      <Card className="mt-4">
        <h2 className="font-heading text-xl">Import history</h2>
        {data.imports.map((item) => <p key={item.id} className="mt-2 text-sm">{item.file_name}: {item.rows_added} added, {item.rows_skipped} skipped</p>)}
      </Card>
    </div>
  );
}

export function AlertsScreen() {
  const { data, update } = useLife();
  const open = data.alerts.filter((alert) => !alert.dismissed_at);
  return (
    <div>
      <PageTitle title="Alerts" />
      <MoneyNav current="/money/alerts" />
      <Card className="mb-4 grid gap-2 md:grid-cols-3">
        <Field label="Checking floor"><input className={inputClass} type="number" value={data.alert_rules.checking_floor} onChange={(e) => update((draft) => { draft.alert_rules.checking_floor = Number(e.target.value); })} /></Field>
        <Field label="Purchase over"><input className={inputClass} type="number" value={data.alert_rules.purchase_over} onChange={(e) => update((draft) => { draft.alert_rules.purchase_over = Number(e.target.value); })} /></Field>
        <Field label="Bill days"><input className={inputClass} type="number" value={data.alert_rules.bill_days} onChange={(e) => update((draft) => { draft.alert_rules.bill_days = Number(e.target.value); })} /></Field>
      </Card>
      {!open.length ? <Empty title="All quiet for now ✨ Alerts will show up here only when something needs a look." /> : open.map((alert) => (
        <Card key={alert.id} className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm">{alert.message}</p>
          <Button variant="ghost" onClick={() => update((draft) => { const item = draft.alerts.find((row) => row.id === alert.id); if (item) item.dismissed_at = nowIso(); })}>Dismiss</Button>
        </Card>
      ))}
    </div>
  );
}

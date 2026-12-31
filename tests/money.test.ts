import { describe, expect, it } from "vitest";
import { emptyData } from "../src/lib/empty";
import { billsBetween, billsDueBefore, budgetPeriod, nextUnpaid, parseAmount, payBill, safeToSpend, undoPayment, unpaidBills } from "../src/lib/money";
import type { Bill, Transaction } from "../src/lib/types";

const bill = (patch: Partial<Bill> = {}): Bill => ({ id: "b", name: "Rent", amount: 900, amount_varies: false, due_date: "2027-01-31", repeat: "monthly", autopay: false, paid_dates: [], updated_at: "", ...patch });

describe("amounts people type", () => {
  it("reads the usual ways of writing money", () => {
    expect(["$1,200.50", "12", "4,50", " 3. "].map(parseAmount)).toEqual([1200.5, 12, 4.5, 3]);
  });
  it("turns away anything else", () => {
    expect(["", "abc", "-5", "0", "1.2.3"].map(parseAmount)).toEqual([null, null, null, null, null]);
  });
});

describe("bills", () => {
  it("moves a repeating bill on when it is paid, and back when that is undone", () => {
    const data = emptyData();
    data.bills = [bill()];
    payBill(data, "b", "2027-01-30");
    expect(nextUnpaid(data.bills[0], "2027-01-30")).toBe("2027-02-28");
    payBill(data, "b", "2027-02-20");
    expect(nextUnpaid(data.bills[0], "2027-02-20")).toBe("2027-03-31");
    undoPayment(data, "b");
    expect(nextUnpaid(data.bills[0], "2027-02-20")).toBe("2027-02-28");
  });
  it("is finished with a one-time bill once it is paid", () => {
    expect(unpaidBills([bill({ repeat: "none", paid_dates: ["2027-01-31"] })], "2027-01-30")).toEqual([]);
  });
  it("counts a late bill as money still owed", () => {
    expect(billsDueBefore([bill()], "2027-02-03", "2027-02-05").map((row) => row.due)).toEqual(["2027-01-31"]);
  });
  it("treats autopay as paid once its day has passed", () => {
    expect(nextUnpaid(bill({ autopay: true }), "2027-02-03")).toBe("2027-02-28");
  });
  it("shows every repeat inside a range", () => {
    expect(billsBetween([bill({ repeat: "weekly", due_date: "2027-01-01" })], "2027-01-08", "2027-01-22").map((row) => row.due)).toEqual(["2027-01-08", "2027-01-15", "2027-01-22"]);
  });
});

it("rolls a weekly budget forward to the week that holds today", () => {
  const line = { period_start: "2026-12-01", period_end: "2026-12-07" };
  expect(budgetPeriod(line, "2026-12-07")).toEqual({ start: "2026-12-01", end: "2026-12-07" });
  expect(budgetPeriod(line, "2026-12-31")).toEqual({ start: "2026-12-29", end: "2027-01-04" });
});

describe("spending logged by hand", () => {
  const make = (over: Partial<Transaction>) => {
    const data = emptyData();
    data.accounts = [{ id: "a", name: "Checking", type: "checking", balance: 500, as_of: "2026-12-30", institution: "", plaid_item_id: null, plaid_account_id: null, updated_at: "2026-12-30T10:00:00.000Z" }];
    data.transactions = [{ id: "t", account_id: "a", date: "2026-12-31", description: "Shop", amount: -18, category: "Other", pending: false, source: "manual", import_hash: "t", plaid_transaction_id: null, updated_at: "2026-12-31T10:00:00.000Z", ...over }];
    return data;
  };
  it("comes out of what is safe to spend", () => {
    expect(safeToSpend(make({}), "2026-12-31").checking).toBe(482);
  });
  it("is not taken twice once the balance is newer, or when the bank reported it", () => {
    expect(safeToSpend(make({ updated_at: "2026-12-30T09:00:00.000Z" }), "2026-12-31").checking).toBe(500);
    expect(safeToSpend(make({ date: "2026-12-29" }), "2026-12-31").checking).toBe(500);
    expect(safeToSpend(make({ source: "csv" }), "2026-12-31").checking).toBe(500);
  });
});

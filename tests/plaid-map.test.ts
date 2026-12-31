import { describe, expect, it } from "vitest";
import { accountBalance, accountType, category, matchTransactions, plaidHash, type PlaidTransaction, type SavedTransaction } from "../src/lib/plaid-map";

describe("plaid mapping", () => {
  it("uses available money for checking and the amount owed for cards", () => {
    const checking = { account_id: "a", name: "Checking", mask: "0000", type: "depository", subtype: "checking", balances: { available: 90, current: 100 } };
    const card = { ...checking, type: "credit", subtype: "credit card" };
    expect([accountType(checking), accountBalance(checking)]).toEqual(["checking", 90]);
    expect([accountType(card), accountBalance(card)]).toEqual(["credit", 100]);
  });

  it("sorts groceries apart from dining", () => {
    const tx = { transaction_id: "t", account_id: "a", date: "2026-12-31", name: "x", amount: 1, pending: false };
    expect(category({ ...tx, personal_finance_category: { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_GROCERIES" } })).toBe("Groceries");
    expect(category({ ...tx, personal_finance_category: { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_COFFEE" } })).toBe("Dining");
  });
});

describe("matching bank transactions", () => {
  const tx = (over: Partial<PlaidTransaction> = {}): PlaidTransaction => ({ transaction_id: "t1", account_id: "a", date: "2026-12-30", name: "COFFEE SHOP 123", amount: 6.5, pending: false, ...over });
  const row = (over: Partial<SavedTransaction> = {}): SavedTransaction => ({ id: "mine", date: "2026-12-29", description: "Latte with Sam", amount: -6.5, category: "Dining", import_hash: "h", ...over });
  const run = (changed: PlaidTransaction[], saved: SavedTransaction[] = [], byHand: SavedTransaction[] = [], rules: { pattern: string; category: string }[] = []) => {
    let next = 0;
    return matchTransactions({ changed, saved, byHand, rules, newId: () => `new${next += 1}` });
  };

  it("counts spending as money out", () => {
    expect(run([tx()])[0]).toMatchObject({ id: "new1", amount: -6.5, description: "COFFEE SHOP 123" });
  });

  it("does not count a spend twice when it was already typed in", () => {
    const rows = run([tx()], [], [row()]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "mine", description: "Latte with Sam", category: "Dining", date: "2026-12-29", plaid_transaction_id: "t1" });
  });

  it("matches each typed-in spend once", () => {
    const rows = run([tx(), tx({ transaction_id: "t2" })], [], [row()]);
    expect(rows.map((item) => item.id)).toEqual(["mine", "new1"]);
  });

  it("leaves a typed-in spend alone when the amount or week differs", () => {
    expect(run([tx()], [], [row({ amount: -6.75 })])[0].id).toBe("new1");
    expect(run([tx()], [], [row({ date: "2026-12-20" })])[0].id).toBe("new1");
  });

  it("turns a pending charge into the posted one", () => {
    const pending = row({ id: "p", import_hash: plaidHash("pending") });
    const rows = run([tx({ transaction_id: "posted", pending_transaction_id: "pending" })], [pending]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "p", import_hash: plaidHash("posted"), pending: false, date: "2026-12-30" });
  });

  it("keeps a category the person picked, and uses their rules for new ones", () => {
    expect(run([tx()], [row({ import_hash: plaidHash("t1"), category: "Health" })])[0].category).toBe("Health");
    expect(run([tx()], [], [], [{ pattern: "coffee", category: "Bills" }])[0].category).toBe("Bills");
  });
});

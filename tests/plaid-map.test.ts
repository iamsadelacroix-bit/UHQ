import { describe, expect, it } from "vitest";
import { accountBalance, accountType, category } from "../src/lib/plaid-map";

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

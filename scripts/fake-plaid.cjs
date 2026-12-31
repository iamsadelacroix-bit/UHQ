// Test only: loaded with NODE_OPTIONS=--require, it answers Plaid's API with a pretend bank.
const real = globalThis.fetch;
let needsLogin = false;
const day = (back) => new Date(Date.now() - back * 86400000).toISOString().slice(0, 10);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith("https://sandbox.plaid.com/")) return real(input, init);
  const path = new URL(url).pathname;
  const body = JSON.parse(init?.body ?? "{}");
  if (path === "/link/token/create") return json({ link_token: body.access_token ? "link-again" : "link-new" });
  if (path === "/item/public_token/exchange") {
    needsLogin = body.public_token === "needs-login";
    return json({ access_token: "access-test", item_id: "item-test" });
  }
  if (path === "/item/remove") return json({ removed: true });
  if (path === "/accounts/get") {
    if (needsLogin) {
      needsLogin = false;
      return json({ error_code: "ITEM_LOGIN_REQUIRED" }, 400);
    }
    return json({ accounts: [{ account_id: "acc", name: "Everyday Checking", mask: "4321", type: "depository", subtype: "checking", balances: { available: 812.5, current: 900 } }] });
  }
  if (path === "/transactions/sync") {
    const base = { account_id: "acc", personal_finance_category: { primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_COFFEE" } };
    if (body.cursor) return json({ added: [], modified: [], removed: [], next_cursor: body.cursor, has_more: false });
    return json({
      added: [
        { ...base, transaction_id: "tx-1", date: day(1), name: "CORNER CAFE 55", merchant_name: "Corner Cafe", amount: 7.77, pending: false },
        { ...base, transaction_id: "tx-2", date: day(2), name: "PAYROLL", amount: -1200, pending: false, personal_finance_category: { primary: "INCOME", detailed: "INCOME_WAGES" } },
      ],
      modified: [], removed: [], next_cursor: "cursor-1", has_more: false,
    });
  }
  return json({ error_code: "UNKNOWN" }, 400);
};

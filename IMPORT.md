# Import endpoint

`POST /api/import` and `GET /api/import`

Header: `Authorization: Bearer YOUR_PERSONAL_IMPORT_TOKEN`

Create or revoke that token in Settings. A token can only read and write the account that created it. The old shared `IMPORT_TOKEN` environment variable is no longer accepted.

Send JSON. A daily sync can repeat the same payload. Accounts, transactions, events, bills, and debts are matched and updated instead of duplicated. A pending transaction that later posts updates the pending row when the description and amount match within 5 days, or when `plaid_transaction_id` matches.

Invalid rows are rejected. The response lists every failure. Nothing is skipped silently.

## Shape

```json
{
  "accounts": [
    {
      "name": "Everyday checking",
      "type": "checking",
      "balance": 286.4,
      "as_of": "2026-12-30",
      "institution": "Neighborhood Bank",
      "plaid_account_id": "acc_checking_1"
    }
  ],
  "transactions": [
    {
      "account": "Everyday checking",
      "date": "2026-12-29",
      "description": "Corner market",
      "amount": -28.46,
      "category": "Groceries",
      "pending": true,
      "plaid_transaction_id": "txn_1001"
    }
  ],
  "events": [
    {
      "external_id": "shift-2026-12-30",
      "title": "Evening shift",
      "date": "2026-12-30",
      "start": "16:00",
      "end": "21:00",
      "location": "Harbor Market"
    }
  ],
  "bills": [
    {
      "name": "Phone",
      "amount": 35,
      "due_date": "2027-01-02",
      "repeat": "monthly",
      "autopay": true
    }
  ],
  "debts": [
    {
      "creditor": "Store card",
      "starting_balance": 480,
      "current_balance": 310,
      "apr": 22.9,
      "minimum_payment": 25,
      "due_day": 18
    }
  ],
  "appointments": [
    { "title": "Dental cleaning", "kind": "Medical", "date": "2027-01-04", "start": "10:00", "place": "Harbor Dental", "address": "18 Willow Street" }
  ],
  "routines": [
    { "title": "Sunday reset", "area": "home", "cadence": "weekly", "weekdays": [0], "items": ["Plan the week"] }
  ],
  "beauty": [
    { "name": "Brows", "last_done": "2026-12-12", "interval_count": 3, "interval_unit": "weeks", "provider": "North Studio" }
  ],
  "vision": [
    { "year": 2027, "kind": "statement", "body": "Keep a steadier week." }
  ],
  "brain_dump": [
    { "body": "Ask about the Saturday market hours" }
  ],
  "notes": [
    {
      "id": "note-briefing-2026-12-30",
      "kind": "briefing",
      "body": "Shift starts at 4:00 PM. Water is at 2 glasses."
    },
    {
      "kind": "insight",
      "body": "Not enough paired days yet to compare sleep and spending."
    }
  ]
}
```

Dates are `YYYY-MM-DD`. Times are 24-hour `HH:MM` in the payload and shown as 12-hour time in the app. Amounts are numbers: spending is negative, income is positive.

Matching rules:

- Account: `id`, then `plaid_account_id`, then name plus institution.
- Transaction: `plaid_transaction_id`, then `import_hash`, then a pending row with the same description and amount within 5 days.
- Event: `id`, then `external_id`. If both are missing, title plus date plus start.
- Bill: `id`, then name.
- Debt: `id`, then creditor.
- Note: `id` when you send one. If `id` is missing, the same `kind` and body updates the existing note. `kind` is `briefing` or `insight`.
- Appointment: `id`, then title plus date.
- Routine: `id`, then title. `items` adds checklist lines.
- Beauty: `id`, then name.
- Vision: `id`, then the same statement on that year's board.
- Brain dump: `id`, then the same body.

`GET /api/import` with the same personal token returns that account's brain dump items.

Success looks like:

```json
{
  "ok": true,
  "accounts": { "created": 1, "updated": 0 },
  "transactions": { "created": 1, "updated": 0 },
  "events": { "created": 1, "updated": 0 },
  "bills": { "created": 1, "updated": 0 },
  "debts": { "created": 1, "updated": 0 },
  "notes": { "created": 2, "updated": 0 },
  "failures": []
}
```

If any row is invalid, the status is 400 and `failures` names the list, index, and reason.

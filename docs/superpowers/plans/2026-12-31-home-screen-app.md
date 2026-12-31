# Home-screen app plan

**Spec:** `docs/superpowers/specs/2026-12-31-home-screen-app-design.md`. Built inline, one commit per task, on `claude/confident-pascal-o4ahvn`.

## Constraints
Next 16.5 (read its bundled docs), React 19, no new dependencies, no migration, no disabled tests, existing accessible names kept unless the design moves them.

## Tasks
- [x] **1. Saving and opening offline.** `src/lib/sync.ts` (`retryDelay(attempt)`, `resolveMode(status, remembered, hasCopy)`), `src/lib/store.tsx`, `src/components/app-frame.tsx`, `src/components/shell.tsx`, `public/sw.js`. Tests: `tests/sync.test.ts`, `tests/clock.test.ts`, `tests/e2e/offline.spec.ts`.
- [x] **2. Today's schedule sheet.** `src/lib/day.ts` (`daySchedule(data, date, clock)` → earlier/now/later/anytime), `src/components/day-sheet.tsx`, `screens/today.tsx`. Tests: `tests/day.test.ts`, e2e.
- [x] **3. Sunday resets.** `src/lib/routines.ts` (`toggleStep`, `saveRoutine`, `removeRoutine`, `resetSlots`), `src/components/routines.tsx`, Wellness and Home & Life. Tests: `tests/routines.test.ts`, e2e.
- [x] **4. The + button.** `src/components/quick-add.tsx`, shell. Tests: e2e per kind.
- [x] **5. Calm screens.** Tasks, money, career, planner, meals: list first, form in a sheet; no browser prompts; readable dates; type scale; missing colors.
- [x] **6. Remaining bugs, full pass, before/after pictures.**
- [x] **7. Bank connections.** Merge `plaid`, encrypted tokens, daily refresh in `/api/cron/banks`. Tests: `tests/e2e/bank.spec.ts`.

## Review focus
- Server reachable but failing (500, 429) while edits are queued: edits stay, message shows, no request storm.
- A second person signing in on the same phone sees none of the first person's data.
- Reset steps edited after some were ticked: ticks on kept steps survive.
- An event with no end time, or one crossing midnight, still appears in the right group.
- Storage full on the device: the app keeps working and says so.

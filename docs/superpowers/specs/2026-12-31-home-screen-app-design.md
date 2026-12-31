# Life HQ as a dependable home-screen app

**Why.** The owner keeps Life HQ on their phone's Home Screen and wants to open it, see the day, add things fast, and trust that nothing is lost.

## Goals
1. **Dependable.** Opens with no signal and shows the last saved information. Edits made offline are kept on the device and sync later. A bad connection never shows sample data in a real account. Anything unsaved is said plainly.
2. **Fast adding.** A thumb-reachable + on every main phone screen: tasks, spending, notes, appointments (plus the existing kinds).
3. **Calm screens.** Lists first; add forms open from an Add button. Larger text, centered tabs, 44px targets, readable dates everywhere.
4. **The dashboard answers "what else is today?"** Tapping "Happening now" or "What's next" opens the whole day: earlier, now, later, anytime.
5. **Two Sunday resets on Wellness**, body and house, tickable there, and editable by each person: name, steps, days, remove, add.

## Kept
Teal look, fonts, three themes, every section, all saved data, no database migration.

## Not in this work
App Store listing. Nothing goes to `main` until the owner says so.

## Added after approval
- Bank connections: the finished `plaid` branch is merged in. Only the owner can connect until `PLAID_OPEN_TO_ALL` is set. It stays hidden until `PLAID_CLIENT_ID` and `PLAID_SECRET` exist in Vercel. The legal text changed, so everyone agrees once more.
- Notifications can be turned on and off in Settings, one row per phone; dead ones are cleaned up by the briefing job.
- "Just say it": a microphone on every main screen. The phone's speech recognition makes the text, `src/lib/parse-note.ts` sorts it on the device, and the person confirms before anything saves. With an Anthropic key and the person's agreement, `/api/capture` sorts it instead, falling back to the device. Phones without speech recognition use the keyboard microphone.
- Spending logged by hand now lowers Safe to Spend until the balance is next updated.

## Approaches
- *Offline:* (a) Next's experimental `useOffline`, which only retries navigations while the app is already open; (b) a service worker that keeps page shells. Picked (b): the request is to open cold with no signal. Shells carry no personal data; `/api` and `/auth` are never cached.
- *Resets:* (a) new tables; (b) the existing routines, which already store steps, days and checks. Picked (b): no migration, and Home & Life stays in step.

## Rules
- Sample data appears only when the server says the app is in demo mode.
- Device copies belong to one account id. A different account signing in clears them first.
- Failed saves retry after 2s, doubling to 60s, and at once when the connection returns.
- Existing routines are never overwritten. A missing reset is offered as a one-tap card, not inserted silently.

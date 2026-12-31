# Life HQ release roadmap

Life HQ is a private web app today. This note is the path to a public release and, later, an Apple App Store listing. No native app is included in the current build.

## What is already in place

- The browser talks to Life HQ through HTTP routes under `/api/`. Screens use the shared client in `src/lib/api-client.ts` and do not open the database directly.
- Sign-in, invites, and saved data are checked on the server. A wrapped app can call the same routes.
- The installed web app uses a manifest, icons, and a service worker. The service worker asks the network first and does not cache API responses.
- Dates and greetings follow each person's saved time zone.

## Before a public web release

- Put the app on a host with HTTPS, a custom domain if you want one, and environment secrets kept off the client.
- Finish email delivery for sign-in codes, invites, and password resets. Test those messages on a real inbox.
- Keep the public Privacy Policy, Terms of Use, and Support pages current. They already say what is stored, where it lives, and how someone can export or delete an account.
- Decide who may create an account. The current app is invite-only. A public release needs either open signup with abuse limits or a clear waitlist.
- Add rate limits on sign-in, coach, import, and password reset.
- Keep backups, and practice restoring one person's data without exposing anyone else's.
- Review accessibility: text size, contrast, keyboard use, and VoiceOver on iPhone.
- Run the production checks against the hosted database, including the rule that one account cannot read another.
- Prepare a status page or at least a way to tell people when Life HQ is paused.

## Before an App Store listing

Apple can reject a thin wrapper around a website. A store build needs a real app shell and a review plan.

- Choose the wrapper: a native shell, or a carefully reviewed web wrapper. The shell should load the same `/api/` routes and keep tokens in the platform keychain, not in page storage alone.
- Add Sign in with Apple if the iOS app offers any other third-party sign-in.
- Support account deletion from inside the app. The web settings screen already has a delete path; the store build must expose it clearly.
- Use `docs/APP_STORE.md` for the privacy nutrition label, support URL, review notes, and required screenshot sizes.
- Handle offline use honestly. Cached pages may open without a network, but saved changes must sync when the phone reconnects, and the app must not show another person's data.
- Request notification permission only after the person turns reminders on. Briefing notifications should stay generic.
- If the app uses the camera, photos, or calendar, ask only at the moment of use and explain why.
- Test resume from the background on a physical iPhone: the greeting, date, next-up item, and briefing must match the time the app comes back.
- Plan for App Review notes: demo account, invite flow, and what the coach does and does not do.
- Keep payments, if any are added later, on Apple's in-app purchase rules. The current app has no paid tier.

## Architecture notes for a later native shell

- Keep new features behind `/api/` routes with the same auth checks as the web app.
- Do not put secrets, service keys, or another person's records in client storage.
- Treat the web UI as one client of that API. A native client should be able to load Today, save a check-in, and sign out without scraping the page.
- Avoid browser-only assumptions that cannot be wrapped, such as requiring a desktop download to finish a core task.

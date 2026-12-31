# Life HQ setup

This guide is for putting Life HQ on the internet. Anyone 13 or older can create a private account. A family invite is optional. You can preview the app first with no accounts: open it locally and use **Continue in demo**. Demo data is invented and stays on that device.

Life HQ is meant for Vercel's free Hobby plan. Do not turn on paid add-ons or paid AI. PostHog is optional and stays off unless its public env vars are set.

## What you need

| Account | Why | Cost |
| --- | --- | --- |
| Vercel Hobby | Hosts the app and gives a free `*.vercel.app` link | Free |
| Supabase Free | Database, email sign-in, private file storage | Free |

Google Cloud is optional. Use it only if you want Gmail and Google Calendar inside Life HQ. Sign-in works with the owner email and password, or a 6-digit email code, so an installed iPhone home-screen app does not have to leave for Safari.

Optional later: a Plaid developer account if you want automatic bank sync. CSV import works without it.

You do **not** need a custom domain or any paid AI service. PostHog is optional.

## 1. Preview without accounts

1. Install Node.js 20 or newer.
2. In the project folder run `npm install` then `npm run dev`.
3. Open the local address and tap **Continue in demo**.

## 2. Create the Supabase project

1. Go to [https://supabase.com](https://supabase.com) and create a free account.
2. Create a new project. Save the database password somewhere safe.
3. Open **Project Settings → API** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key, or the legacy `anon` `public` key → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Secret key, or the legacy `service_role` key → `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` (keep this secret)
4. Open **SQL Editor**, paste the contents of `supabase/migrations/001_init.sql`, and run it. Then run `003_safety.sql`, `004_life.sql`, `005_family.sql`, `006_shared_ids.sql`, `007_reset_notice.sql`, `008_consent.sql`, `009_public.sql`, and `010_welcome.sql`.
5. In the same editor, run this after replacing the email with the one account that may open Life HQ:

```sql
insert into app_owner (id, email)
values (1, 'owner@example.com')
on conflict (id) do update set email = excluded.email;
```

6. Open **Authentication → Providers → Email**. Turn email on. Apply these Auth settings yourself. This guide does not change the live project:
   - `enable_signup`: true
   - `mailer_autoconfirm`: false
   - Captcha protection: on, provider `turnstile`, with the Turnstile secret
   - Custom SMTP: on, so confirmation, reset, and sign-in mail can reach every account. Send confirmation mail from `noreply@uheadquarters.com`.
   - Email templates: paste the subjects and HTML from `supabase/templates/`. This guide does not change the live project.
   The admin account is created with the script below. Public accounts confirm their email through the existing `/auth/callback` PKCE flow, then land on `/verified`.
7. If you also want Google sign-in, turn Google on and set `NEXT_PUBLIC_GOOGLE_SIGNIN=1`.
8. Open **Authentication → URL configuration**. Set the site URL to `https://uheadquarters.com`. Add `https://uheadquarters.com/auth/callback` as a redirect URL so confirmation and reset links can return to Life HQ.
9. Apply the email templates yourself through the Management API. Do not treat this guide as having changed the live project. Subjects:
   - Confirm signup: `You’re almost in — confirm your Life HQ email` with `supabase/templates/confirm-signup.html`
   - Reset password: `Reset your Life HQ password` with `supabase/templates/reset-password.html`
   - Magic link or OTP: `Your Life HQ sign-in code` with `supabase/templates/magic-link.html`
   - Invite, if used: `You are invited to Life HQ` with `supabase/templates/invite.html`
   The welcome email is sent by Life HQ through Resend, not by Supabase. Its HTML is `supabase/templates/welcome.html`.

Free Supabase projects pause after about 7 days of low activity. Life HQ keeps the database awake with a tiny query, and no paid service is required:

- Vercel Hobby runs `/api/cron/keepalive` once a day. The same `CRON_SECRET` used by the briefing crons protects it. A request without `Authorization: Bearer CRON_SECRET` gets 401.
- `.github/workflows/keepalive.yml` calls that same endpoint on Mondays and Thursdays. In the GitHub repository, add secrets `LIFEHQ_URL` (the `https://YOUR-APP.vercel.app` address) and `CRON_SECRET`. The workflow does not print the secret.

The morning, afternoon, and Sunday briefing crons also query the database. If the project still pauses, resume it from the Supabase dashboard. Data is kept. Do not publish the keep-alive URL without the secret.

## 3. Prepare secrets and the owner account

From the project folder, with the Supabase URL, keys, and owner email already exported in your shell:

```bash
node scripts/prepare-deploy-env.mjs
node scripts/create-owner.mjs
```

`prepare-deploy-env.mjs` writes `.env.deploy.local` with mode 600. It generates `TOKEN_ENCRYPTION_KEY`, `IMPORT_TOKEN`, `CRON_SECRET`, Web Push keys, and `OWNER_PASSWORD` when those values are missing. It prints variable names only.

`create-owner.mjs` creates the owner login from that file and does not print the password. Open `.env.deploy.local` yourself to copy the password into the sign-in form.

To send those values to Vercel without printing them:

```bash
node scripts/push-vercel-env.mjs
```

That command needs the Vercel CLI to already be logged in. If you prefer the dashboard, paste each value from the file.

## 4. Create the Vercel project

1. Go to [https://vercel.com](https://vercel.com) and create a free Hobby account.
2. Import this project, or from the project folder run `npx vercel` and follow the prompts.
3. Add the environment variables, then deploy.

Hobby cron jobs run at most once a day and can start anytime in the scheduled hour. Briefings still appear inside the app if a notification is late. The schedules in `vercel.json` are in UTC and land around morning, 2 PM, and Sunday in America/New_York during standard time. In daylight saving time they arrive about an hour later.

## 5. Optional Google connection

This is only for Gmail and Calendar. It is not required to sign in.

1. Go to [https://console.cloud.google.com](https://console.cloud.google.com) and create a project.
2. Enable the **Gmail API** and **Google Calendar API**.
3. Configure the OAuth consent screen as External. Add only your own Google account.
4. Create an OAuth client of type **Web application**.
5. Add `https://YOUR-APP.vercel.app/api/google/callback` as an authorized redirect URI.
6. Copy the client ID and client secret into Vercel.
7. Publish the Google app to **In production**. If it stays in Testing, Google disconnects it every 7 days.

Life HQ asks only for reading mail, composing mail, and reading Calendar. It never sends email until you review the recipient and full message and confirm.

Gmail and Google Calendar stay on the admin account. A Google app in Testing can include up to 100 test users, but each connection expires after 7 days and shows a warning. Offering those connections to other invited people in normal use needs Google verification. Calendar access is a sensitive scope. Gmail access is a restricted scope, and storing that mail on a server also needs a paid security assessment. That assessment is not free, so Life HQ does not offer Gmail or Calendar connect to other members. Google sign-in, if you turn it on, uses only identity scopes.

## 6. Environment variables

| Name | What to paste |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Newer Supabase publishable key |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy anon key, if you are not using the publishable key |
| `SUPABASE_SECRET_KEY` | Newer Supabase secret key |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy service role key, if you are not using the secret key |
| `OWNER_EMAIL` | The admin email. Other people can create their own accounts without an invite. |
| `OWNER_GOOGLE_ID` | Optional. Used only when the owner signs in with Google |
| `TOKEN_ENCRYPTION_KEY` | Long random string for stored Google tokens |
| `GOOGLE_CLIENT_ID` | Optional Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Optional Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Optional `https://YOUR-APP.vercel.app/api/google/callback` |
| `NEXT_PUBLIC_GOOGLE_SIGNIN` | Set to `1` only if the Google button should appear |
| `GROQ_API_KEY` | Optional free Groq key for Coach. Each account is limited to 15 coach replies a day, and the shared key is limited to 80 a day. |
| `CRON_SECRET` | Long random string. Vercel cron sends it automatically if the name matches. The GitHub keep-alive workflow uses the same secret |
| `NEXT_PUBLIC_POSTHOG_KEY` | Optional PostHog project key. Leave unset to keep analytics off |
| `NEXT_PUBLIC_POSTHOG_HOST` | Optional PostHog host, such as `https://us.i.posthog.com` |
| `SUPPORT_EMAIL` | Contact address shown on the Privacy Policy, Terms, and Support pages. Production uses `SUPPORT_EMAIL=support@uheadquarters.com` and site_url `https://uheadquarters.com`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Optional Cloudflare Turnstile site key. Leave empty to skip the bot check |
| `TURNSTILE_SECRET_KEY` | Optional Turnstile secret. Put the same secret in Supabase Auth captcha settings. Leave empty until the site key is set |
| `COACH_GLOBAL_DAILY_CAP` | Shared coach replies per day. Default `300`. Each account still has 15 replies a day |
| `STORAGE_USER_LIMIT_BYTES` | Per-account document storage cap. Default `50000000` (50 MB). Each file stays under 10 MB |
| `RESEND_API_KEY` | Optional sending-only Resend key. After a person verifies their email, Life HQ sends one welcome email from `Life HQ <hello@uheadquarters.com>` with reply-to `support@uheadquarters.com`. Leave empty to skip the welcome email |
| `LIFEHQ_SITE_URL` | Public site URL used in the welcome email button. Production uses `https://uheadquarters.com` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Web Push public key |
| `VAPID_PRIVATE_KEY` | Web Push private key |
| `VAPID_SUBJECT` | `mailto:` plus your email |

If Supabase is configured and `OWNER_EMAIL` is missing, Life HQ stays closed. That is intentional.

Only `NEXT_PUBLIC_SUPABASE_URL` and the anon or publishable key belong in the browser. The service role key, Groq key, cron secret, and encryption key stay on the server. After `npm run build`, run `npm run check:secrets` to confirm the client bundle does not contain those secrets and that production browser source maps are off.

Coach replies, admin actions, imports, exports, restores, and the keep-alive query run only in server route handlers. Every public table uses row level security.

If PostHog is configured, Life HQ still leaves it off until the person turns on **Share anonymous usage and error reports**. It sends page views and errors only. It does not record sessions, it masks inputs, and it does not autocapture page text. Query strings are removed from captured URLs. Persistence stays in this browser. Life HQ does not track people across other companies’ apps or websites, so an App Tracking Transparency prompt is not required. If the PostHog env vars are missing, analytics is a no-op.

## 7. First sign-in

1. Open the Vercel link, including from the installed home-screen app.
2. Enter the owner email and password. Or tap **Email me a code** and type the 6-digit code on the same screen.
3. Create an account at `/sign-up`. The next screen says a verification email was sent. Open the confirmation link in the same browser. `/join` redirects to `/sign-up`. A family invite is optional. The admin cannot open another person’s pages. **Forgot password?** emails a reset link when Supabase can deliver it. A family admin reset code is the fallback for members of that family group, and it can sign in as that member, so only share one when they ask. After a reset, the member sees a notice the next time they open Life HQ.
4. Finish the short setup, or skip it.
5. On iPhone, open the link in Safari, tap Share, then **Add to Home Screen**.
6. After the app is on the Home Screen, open Settings in Life HQ and tap **Turn on notifications**. iPhone only allows that after a tap.

Production starts empty. Demo sample data is not copied into Supabase.

Saves send only the records that changed. A failed load does not write an empty copy over your data.

## 8. Bring in calendar and bank data

- Add events by hand in Planner.
- Import an `.ics` file from Settings.
- Paste a public `https` iCal subscription link in Settings. Apple Calendar can publish a public link.
- Download a CSV from each bank and import it under Money → Transactions. Duplicates are skipped.
- Optional assistant sync: see [IMPORT.md](IMPORT.md) for the exact JSON, including bills, debts, and briefing or insight notes.
- Plaid is not required. The account and transaction tables already have Plaid ID fields for later.

Life HQ never stores bank passwords and cannot move money.

## 9. Phone install notes

- Use Safari on iPhone.
- Sign in with email and password, or the typed code, so the home-screen app stays in its own window.
- Notifications need iOS 16.4 or later and the Home Screen app.
- Lock-screen text stays generic, such as “Your briefing is ready.”

## 10. If something looks wrong

- **Please verify your email first:** open the confirmation link from the same browser that created the account, or tap Resend email.
- **Life HQ is closed:** `OWNER_EMAIL` is missing.
- **The coach is resting. Try tomorrow.** the shared daily coach cap has been reached.
- **Life HQ is paused:** resume the Supabase project.
- **Gmail disconnected:** reconnect from Settings. Other hubs keep working.
- Download a JSON backup from Settings now and then, plus the money and trackers CSV files if you want a spreadsheet. The export contains only the signed-in account. Restore from that JSON merges records by id, rejects a damaged file, and can be run again. The free Supabase plan does not include downloadable backups.
- **Forgot password?** needs the Supabase redirect URL above. If the reset email does not arrive, use an admin reset code.

# Life HQ

A private, single-user personal dashboard. It installs on an iPhone home screen and also works on iPad and desktop.

Without Supabase settings, the app runs in a labeled demo mode with invented sample data stored on the device. See [SETUP.md](SETUP.md) for the accounts and steps needed to go live on Vercel, and [IMPORT.md](IMPORT.md) for the assistant import format.

## Local setup

Requires Node.js 20 or newer.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open the local address shown in the terminal. With no Supabase settings, choose **Continue in demo** to use invented sample data. To connect a database and accounts, follow [SETUP.md](SETUP.md) and fill in `.env.local`. Never commit real environment files.

Run `npm run build` for a production build, `npm test` for unit tests, and `npm run test:e2e` for browser tests.

### Environment variables

Only variable names are listed here. Not every variable is required; many are optional or are fallbacks.

- **Supabase:** `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEY`, `SUPABASE_SECRET_KEYS`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`
- **Owner and Google:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `NEXT_PUBLIC_GOOGLE_SIGNIN`, `OWNER_EMAIL`, `OWNER_GOOGLE_ID`
- **Email, notifications, AI, and analytics:** `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `RESEND_API_KEY`, `RESEND_API_URL`, `SUPPORT_EMAIL`, `TURNSTILE_SECRET_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- **Security, site, and limits:** `COACH_GLOBAL_DAILY_CAP`, `CRON_SECRET`, `LIFEHQ_SIGNUP_LIMIT`, `LIFEHQ_SITE_URL`, `NEXT_PUBLIC_SITE_URL`, `STORAGE_USER_LIMIT_BYTES`, `TOKEN_ENCRYPTION_KEY`
- **Local tests, maintenance scripts, and GitHub Actions:** `LIFEHQ_ADMIN_URL`, `LIFEHQ_DATABASE_URL`, `LIFEHQ_DB`, `LIFEHQ_ENV_FILE`, `LIFEHQ_MAIL_URL`, `LIFEHQ_OTP_TTL_MS`, `LIFEHQ_PROD`, `LIFEHQ_SERVICE_KEY`, `LIFEHQ_STORAGE_DIR`, `LIFEHQ_SUPABASE_PORT`, `LIFEHQ_SUPABASE_URL`, `LIFEHQ_TEST_OTP`, `LIFEHQ_URL`, `MOCK_RESEND_PORT`, `NODE_ENV`, `OWNER_PASSWORD`, `STRANGER_EMAIL`, `STRANGER_PASSWORD`

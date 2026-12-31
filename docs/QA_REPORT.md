# Life HQ QA report

Date: December 31, 2026

This report covers the design QA, the three approved additions, security hardening, and App Store readiness. Demo mode ran locally, and the production stand-in used a local Supabase shim. No owner personal name is in the code.

## Automated results

| Suite | Result |
| --- | --- |
| Unit tests | 42 passed |
| Lint | Passed |
| Schema check | Passed |
| Client secret and source-map check | Passed |
| Demo Playwright | 25 passed |
| Production Playwright | 9 passed |

## App Store readiness

- Public Privacy Policy, Terms of Use, and Support pages load without sign-in and are linked from sign-in, join, and Settings.
- Join requires an unchecked agreement box. The accepted legal version and timestamp are stored, and a version change asks for agreement again.
- Settings offers a data export, then permanent server-side account deletion. The admin must transfer admin before that account can be deleted.
- Life Coach is labeled AI, replies can be reported, crisis messages show 988, and a content filter is in place.
- Safe areas, dark appearance, text scaling, tap targets, labels, and the manifest were checked.
- `docs/APP_STORE.md` has the submission checklist, nutrition-label answers, review notes, export compliance, and the $99 yearly Apple Developer cost.
- PostHog starts only after consent and does not track people across other apps, so no App Tracking Transparency prompt is required.

## Known limits

- Store submission still needs an Apple Developer account and a later iOS wrapper.
- Set `SUPPORT_EMAIL` on the host before sharing the legal pages.
- VoiceOver and Dynamic Type were checked in the browser, not on a physical iPhone.
- Real email delivery and Google connections were not retested on this local stand-in.

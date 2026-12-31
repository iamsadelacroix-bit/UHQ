# Life HQ App Store checklist

This is the later submission checklist for a Capacitor wrapper around the current web app. The web app already includes the legal, consent, deletion, AI-safety, display, and analytics rules below. Do not submit until the owner has an Apple Developer account and a signed iOS build.

Life HQ owner is the only name used here. No personal name belongs in the listing.

## Cost and accounts

| Item | Cost |
| --- | --- |
| Apple Developer Program | $99 per year |
| App Store listing | Included with the program |
| Capacitor / Xcode build | Free tools; a Mac is required to archive and upload |

1. Enroll at [https://developer.apple.com/programs/](https://developer.apple.com/programs/) and pay the $99 yearly fee.
2. Create an App ID and an App Store Connect record for Life HQ.
3. Wrap the production web app with Capacitor, set the bundle ID, and add the privacy, terms, and support URLs.
4. Archive in Xcode, upload, and submit for review.

## App Privacy (“nutrition label”)

Answers below follow the current data flows.

**Data used to track you:** No. PostHog stays off until the person opts in. It stores a first-party id in this app only. Life HQ does not track people across other companies’ apps or websites, and it does not use the advertising identifier. No App Tracking Transparency prompt is required.

**Data linked to the user**

| Data | Collected | Purpose | Linked | Tracking |
| --- | --- | --- | --- | --- |
| Email address | Yes | Account sign-in | Yes | No |
| User ID | Yes | Keep each account separate | Yes | No |
| Other user content (tasks, plans, wellness, money notes, documents, coach messages, design choices) | Yes | Show that person’s Life HQ | Yes | No |
| Product interaction, only after analytics consent | Optional | Usage and error reports | No, unless PostHog is later configured to identify users. Current code does not call `identify`. | No |
| Crash / error data, only after analytics consent | Optional | App function | No | No |

**Data not collected:** precise location, contacts, photos beyond files the person uploads, health records from HealthKit, payment info, browsing history outside the app, advertising data.

**Third parties**

- Supabase stores accounts and Life HQ records.
- Vercel hosts the app.
- Groq receives a coach message and the Life HQ context the person allowed, only when they ask the coach.
- PostHog receives anonymous usage and errors only after consent.
- Google is used only if the admin connects Gmail or Calendar, or if Google sign-in is turned on.

**Privacy Policy URL:** `https://uheadquarters.com/privacy`  
**Support URL:** `https://uheadquarters.com/support`

## Age rating

Answer the App Store Connect questionnaire from the current product:

- Unrestricted web access: No. The app is a private dashboard, not a browser.
- User-generated content: Yes, the person can save their own notes and, if the admin connects Gmail, see their own mail. There is no public feed.
- Messaging or chat: Yes, with the AI coach. Replies can be reported in the app.
- Medical or treatment information: The coach can discuss wellness notes the person saved. It is labeled AI and is not medical advice.
- Guns, contests, horror, mature themes: No.
- Age: 13+ because accounts require a minimum age of 13, the product is not directed at children under 13, and the app includes the AI coach and optional mail. Confirm the questionnaire in App Store Connect at submission time.

## Screenshots

Capture the production app, not demo sample data, on these sizes:

| Device | Size |
| --- | --- |
| iPhone 6.9" | 1320 × 2868 or 1290 × 2796 |
| iPhone 6.5" | 1284 × 2778 or 1242 × 2688 |
| iPad 13" | 2064 × 2752 or 2048 × 2732 |

Required screens: sign-in with legal links, Today, Planner, Wellness, Money, Coach with the AI label, Settings with export and delete.

## Review notes and demo account

Create a confirmed review account on production. Do not put the owner password in review notes.

- Demo account: a public account created at `/sign-up`, then confirmed by email. An invite is optional.
- Sign-in: email and password on the sign-in screen. No purchase.
- The reviewer can open Privacy, Terms, and Support without signing in.
- Anyone 13 or older can register. Each account stays private.
- Account deletion and data export are in Settings. The family admin must transfer admin first if other members remain in that family group.
- Coach is labeled AI. A reply can be reported. Crisis topics show 988 and local emergency services.
- Contact: the `SUPPORT_EMAIL` address shown on `/support`.

Do not put the owner password in review notes.

## Export compliance

Life HQ uses standard HTTPS only. It does not include custom encryption beyond HTTPS and the platform keychain or browser storage used by the host. In App Store Connect, answer that the app uses encryption and qualifies for the exemption for standard HTTPS.

## In-app requirements already built

- Public Privacy Policy, Terms of Use, and Support pages.
- Public sign-up with email confirmation, agreement, stored version and timestamp, and re-acceptance when the version changes.
- In-app account deletion, with a data-export offer first.
- AI label, reply reports, crisis text, and a content filter.
- Safe areas, dark appearance (Velvet Midnight, including system dark mode before a look is saved), text scaling, 44-point tap targets, and VoiceOver labels on primary controls.
- PostHog starts only after consent.

## Later Capacitor steps

1. Add iOS safe-area handling already present in the web layout.
2. Use the same production URL or a bundled build that still calls the server for coach, export, and deletion.
3. Keep `NSUserTrackingUsageDescription` out of Info.plist. Tracking is not used.
4. Add a launch screen that matches the Life HQ background `#F4F3F0`.
5. Test VoiceOver, Dynamic Type, dark appearance, and account deletion on a device before upload.
6. Coach reports are stored in `coach_reports` for the Life HQ owner to review. They are not a public feed.

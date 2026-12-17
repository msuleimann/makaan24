# Launch decision (2026-12-17)

| Stage | Decision | Conditions / blockers |
|---|---|---|
| **Local development (Mac)** | ✅ **GO** | `npm run dev:up` / `npm run dev:down`; DB on 127.0.0.1:55432, data volume kept. Requires `npm ci` once after this update (dev.sh does it automatically). |
| **Limited trial (staging, invited testers)** | 🟡 **GO after 4 human steps** | (1) EU server + domain, (2) SMTP provider, (3) create admin via CLI + enable 2FA, (4) daily encrypted backups with off-site copy. Keep `LISTING_REVIEW=all`, `SEO_INDEXING=false`, optional basic auth; testers told it is a test. CI must be green incl. container job. |
| **Public launch Germany** | ❌ **NO-GO** | Missing Impressum data (§ 5 DDG) → the app refuses `PUBLIC_LAUNCH=true`; legal texts have 10 placeholders and need a lawyer (privacy, terms, DSA, BFSG); DPAs with hosting + mail provider; non-residential energy data (GModG/GEG § 87) not modelled; penetration test recommended; monitoring/alerting set up. |
| **Public launch Syria** | ❌ **NO-GO** (same blockers) + | sanctions/legal check for Syrian agencies and any payments; decide admin access from outside the EU. |
| **Android (Google Play)** | ❌ **NO-GO for store** / ✅ internal test build possible | needs Play Console account, signing key, release build on the Mac, data-safety form, privacy URL (= `/datenschutz/` on the live domain), App Links domain. |
| **iOS (App Store)** | ❌ **NO-GO for store** / ✅ TestFlight after account | needs Apple Developer account, Xcode build, privacy labels, review notes, account deletion in app (✅ implemented). |

No public deployment, DNS change, store submission or spending was done.

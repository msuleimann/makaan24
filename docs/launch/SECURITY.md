# Security – threat model and controls

Status 2026-12-17, release 1.2.0 (branch `launch/hardening`). This document describes what is implemented and
tested. It does **not** claim the platform is "fully secure": no external penetration test has been done yet.

## 1. Assets and actors

| Asset | Why it matters |
|---|---|
| Accounts (email, password hash, sessions, 2FA secrets) | account takeover → fraud listings, messages in the victim's name |
| Private data (email, private phone, exact address, messages, unpublished photos) | GDPR breach, stalking risk |
| Staff/admin powers | mass removal, data export, user suspension |
| Listing integrity | fraud (advance-payment scams), discrimination, fake listings |
| Availability | DoS through uploads, search, messaging |
| Backups and secrets | full compromise |

Actors: anonymous visitors, registered users, malicious advertisers (scammers), compromised accounts,
moderators/admins (incl. insider mistakes), bots, an attacker with access to the server or a backup copy.

## 2. Threats → controls (STRIDE summary)

| Threat | Control | Test / evidence |
|---|---|---|
| Credential stuffing / brute force | per-IP rate limits on login, register, reset; generic errors; common/guessable passwords rejected at register, reset, setup and change; argon2id (m=19 MiB, t=2, p=1); legacy bcrypt rehashed on login | e2e "rate-limits login attempts", "generic error", "upgrades legacy bcrypt", weak password in registration test; unit `password-policy.spec.ts` |
| Account enumeration | register/forgot always return the same 202 body | e2e "registration does not reveal…" |
| Session theft | access token 15 min in memory only; refresh token rotated on each use, stored hashed, family revoked on reuse; web: HttpOnly + Secure + SameSite=Strict cookie scoped to `/api/auth`; app: Keychain/Keystore via secure storage | e2e "hardened refresh cookie… rotates" |
| CSRF on cookie endpoint | refresh/logout require `X-Requested-With: makaan24` (not settable cross-site without CORS preflight) + SameSite=Strict + strict CORS allow-list | same test |
| Stolen/compromised session | "log out everywhere" bumps `tokenVersion` (access tokens invalid immediately); password change/reset revokes all sessions; suspension effective on next request | e2e "logout everywhere…", "suspended users are locked out immediately" |
| Admin account takeover | TOTP 2FA mandatory for MODERATOR/ADMIN (`MFA_REQUIRED`), secrets AES-256-GCM encrypted, single-use recovery codes (hashed); admins created via CLI with one-time setup link (no default password) | e2e "staff … cannot use admin endpoints without 2FA", "TOTP 2FA … recovery codes" |
| Privilege escalation / mass assignment | deny-by-default guards (`Auth({roles})`), DTO whitelist + `forbidNonWhitelisted`; role/status not in profile DTO; last admin protected | e2e "profile updates cannot change role", "last administrator…" |
| IDOR on listings/images/messages | ownership checks in services; conversations only for participants | e2e "other users cannot modify…", "only participants can read" |
| Data leakage in public API | explicit public presenter (no email, private phone, exact address unless opted in, approximate coordinates) | e2e "public responses never expose…", "approximate coordinates" |
| Private photo leakage | photos of unpublished listings only via HMAC-signed, expiring URLs with `no-store`; service worker never caches signed URLs | e2e "images of unpublished listings need a signed URL" |
| Malicious uploads (polyglots, decompression bombs, EXIF location) | MIME allow-list, decode with sharp (`limitInputPixels` 40 MP), minimum size, re-encode to WebP (drops EXIF/GPS), random file names, served by the API not a static dir, 2 concurrent decodes, per-listing advisory lock, per-account quota, orphan cleanup | e2e upload tests (type, tiny, too many, concurrency, quota, orphans) |
| XSS | React escaping; no `dangerouslySetInnerHTML` with user data (only JSON-LD with `<` escaped); strict CSP with a fresh script nonce per request and `'strict-dynamic'` (no `'unsafe-inline'` scripts), `frame-ancestors 'none'`, `object-src 'none'`; API CSP `default-src 'none'` | browser smoke step "strict CSP header with nonce and no CSP violations" |
| Injection | Prisma parameterised queries; raw SQL only with tagged templates | code review |
| Fraud listings | risk flags (new account, duplicate content, contact data in text, suspicious phrases, price outliers) → human review; daily listing limit; reporting without account | e2e "risky listings go to human review" |
| Spam via messages | 30 messages/h, 10 new conversations/h, blocking, reporting; email notifications contain only a link | e2e "blocking works" |
| Account deletion vs. other users' data | deleting an account keeps conversations for the other party with the author anonymised (`senderId`/`buyerId` set to null, shown as "Gelöschtes Konto"); replying is blocked | e2e "deleting an account keeps the conversation…" |
| Insider misuse | audit log of staff actions with reason (secrets filtered); admin-only user management; staff can **view** others' listings but change them only through moderation endpoints (reason + audit), never through owner endpoints; suspending accounts is ADMIN-only; an appeal must be decided by someone other than the original decider | e2e "staff actions are audited", "staff change other people's listings only through moderation", "appeal … SAME_REVIEWER" |
| Listing access by ID (IDOR) | owner endpoints require creator or active agency membership; delete/archive only creator or agency OWNER; removed members lose access immediately | e2e trust suite, `e2e/batch2.mjs` |
| Rate limits behind the web server | server-rendered pages (listing, search, home) call the API from the web container; with the shared `INTERNAL_API_KEY` they pass the visitor IP (taken from Caddy's `X-Forwarded-For`), so limits stay per visitor and one busy server cannot exhaust a single bucket. Without the exact key (timing-safe compare) the header is ignored. Key required on staging/production; never sent to browsers (checked: not in client bundles). | e2e "server-side requests … limited per visitor only with the internal key" |
| Alert unsubscribe links | HMAC per saved search with a purpose-derived key; POST only (link scanners cannot trigger it); wrong signature → 404 without detail | e2e discovery suite |
| Map privacy | public positions are rounded (~500 m) or district/city centres; exact address only with the advertiser's opt-in | e2e discovery suite |
| DoS | global 120 req/min/IP + stricter route limits, JSON body 256 KB, upload size limits, Caddy body limit 30 MB, pagination caps (limit ≤ 50, page ≤ 500) | load test (429 under burst) |
| Supply chain | lockfiles, exact versions for critical deps, `npm audit --omit=dev` = 0 known vulns (backend + frontend, 2026-12-17), CI secret scan (gitleaks) + Trivy image scan | `docs/launch/evidence` |
| Secrets in repo | `.env*` ignored, only examples tracked; history scan for common key formats clean | git grep scan |
| Backup theft | backups encrypted with age public key; private key offline | `backup-restore.md` |
| Misconfiguration in production | `validateEnv` refuses weak/missing secrets, NODE_ENV≠production, localhost SMTP, payments flag, public launch without Impressum data | unit `env.validation.spec.ts` |

## 3. OWASP ASVS 5.0 Level 2 – coverage (summary)

| Chapter | Status | Notes |
|---|---|---|
| V1 Encoding & sanitisation | ✅ | ORM, React, JSON-LD escaped |
| V2 Validation & business logic | ✅ | class-validator whitelist; lifecycle state machine; limits |
| V3 Web frontend security | ✅ | nonce-based CSP (`frontend/src/middleware.web.ts`), no inline scripts without nonce; styles still allow inline (Tailwind/Next) |
| V4 API & web service | ✅ | CORS allow-list, content types, rate limits |
| V5 File handling | ✅ | see uploads |
| V6 Authentication | ✅ | argon2id, 10+ chars with letters+digits, no composition beyond that, offline check against the 10 000 most common passwords plus site words and the user's own name/email (`WEAK_PASSWORD`); an online breach-corpus check (HIBP k-anonymity) would need a decision to call an external service |
| V7 Session management | ✅ | rotation, reuse detection, revocation, absolute lifetime 30 days |
| V8 Authorization | ✅ | deny by default, tests for IDOR |
| V9 Self-contained tokens | ✅ | short JWT, `ver` + status checked per request |
| V10 OAuth | ⚪ | not used |
| V11 Cryptography | ✅ | Node crypto, AES-256-GCM, HMAC-SHA256, constant-time compare |
| V12 Secure communication | 🟡 | HSTS + TLS via Caddy; HSTS preload decision open |
| V13 Configuration | ✅ | env validation, no stack traces, Swagger off in production |
| V14 Data protection | ✅ | minimisation, export/delete, no-store for private media |
| V15 Secure coding & architecture | 🟡 | dependency hygiene ok; no SBOM published yet |
| V16 Logging & error handling | 🟡 | audit log ✅; central log shipping/alerting ❌ (OPERATIONS.md) |
| V17 WebRTC | ⚪ | not used |

## 4. OWASP API Security Top 10 (2023)

API1 BOLA ✅ (ownership checks + tests) · API2 Broken auth ✅ · API3 Property-level auth ✅ (presenters, whitelist) ·
API4 Resource consumption ✅ (limits, quotas) · API5 Function-level auth ✅ (roles guard, MFA for staff) ·
API6 Sensitive business flows 🟡 (listing/message limits; no CAPTCHA – deliberately, to avoid third-party tracking) ·
API7 SSRF ✅ (server only calls its own API) · API8 Misconfiguration ✅ ·
API9 Inventory 🟡 (Swagger only in dev; keep an endpoint list per release) · API10 Unsafe consumption ✅ (webhooks HMAC-verified, deduplicated).

## 5. Mobile (OWASP MASVS 2.0)

| Area | Status |
|---|---|
| STORAGE | ✅ refresh token in Keychain/Keystore (`@aparajita/capacitor-secure-storage`), Android `allowBackup=false` |
| CRYPTO | ✅ no custom crypto in the app |
| AUTH | ✅ same server-side controls; app uses `X-Client: app` with body refresh token |
| NETWORK | 🟡 HTTPS only (`allowMixedContent=false`); certificate pinning not used (deliberate: rotation risk) |
| PLATFORM | ✅ deep links only to an allow-list of in-app paths (no open redirect); camera/photo usage strings |
| CODE | 🟡 release builds not produced here (no Android SDK / Xcode in sandbox) |
| RESILIENCE | ⚪ no anti-tamper (not needed for this risk level) |
| PRIVACY | ✅ no trackers/SDKs; privacy labels to fill in store consoles |

## 6. Known residual risks / follow-ups

1. No external penetration test; recommended before public launch (scope: auth, uploads, admin).
2. Password check is offline (common list); no online breach-corpus lookup.
3. Logs and alerts are local only (no central monitoring yet).
4. Email deliverability (SPF/DKIM/DMARC) depends on the chosen provider.

## 7. Reporting vulnerabilities

`/.well-known/security.txt` (RFC 9116) is generated from the operator email configured on the API (404 until it is set) and points to the contact form topic "Sicherheitslücke melden" (`SECURITY`).

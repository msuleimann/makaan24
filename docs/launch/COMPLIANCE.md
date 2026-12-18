# Compliance matrix – Makaan24 (Germany + Syria)

Status as of **2026-12-17**. This is an engineering assessment, **not legal advice**. Every row marked
"legal check" must be confirmed by a lawyer before the public launch in Germany.
Legend: ✅ implemented and tested · 🟡 partly / needs operator data · ❌ open · ⚪ probably not applicable (justify).

Sources were checked on 2026-12-17 (gesetze-im-internet.de, eur-lex.europa.eu, bundesnetzagentur.de, bmwk/bmwsb, EU Commission).

## 1. Operator identity and transparency

| Topic | Source | Applies? | Implementation | Evidence | Status / open questions |
|---|---|---|---|---|---|
| Impressum (provider identification) | § 5 DDG (replaced § 5 TMG since 14.05.2024): name, address for service, fast electronic contact incl. email, register + number, VAT ID, authority if licensed, representative for legal persons | Yes, commercial online service targeting Germany | `/impressum/` reads `OPERATOR_*` from the server (`GET /api/config`); shows a red warning while incomplete; `PUBLIC_LAUNCH=true` refuses to start without name, address, email; link in every footer and in the app | screenshot `02-impressum.jpg`; unit test `env.validation.spec.ts` | ❌ **Blocks public launch**: real operator data missing. No data was invented. |
| Commercial advertisers' provider ID | § 5 DDG for agencies; UWG § 5a (material information) | Yes for agencies | Agency profile (name, address, register, licence § 34c, contact), shown on each agency listing; verification by staff | e2e `trust.e2e-spec.ts` (agency verification) | 🟡 agency verification is manual; define documents checked |
| Ranking transparency | DSA Art. 27; P2B-VO 2019/1150 Art. 5 (only toward business users); UWG § 5b(2) | Yes | Terms § 5 + search page "how results are ordered": user-selected sort, no personalisation; paid placement labelled "Anzeige" (payments sandbox only, off) | search page, `legal/de.ts` | ✅ (re-check when paid features go live) |

## 2. Data protection

| Topic | Source | Applies? | Implementation | Evidence | Status / open questions |
|---|---|---|---|---|---|
| Privacy notice | Art. 13/14 GDPR | Yes | `/datenschutz/` de (binding) + en/ar; purposes, legal bases, recipients, retention, rights, complaint authority | `legal/*.ts` | 🟡 placeholders: hosting + email processor, DPO, retention numbers, supervisory authority (`npm run check:legal -- --strict` fails until filled) |
| Lawful basis / data minimisation | Art. 5, 6, 25 GDPR | Yes | Public responses use a minimal include (no email, no private phone; private advertisers shown as "First L."); exact address only when owner opts in; approximate coordinates (~1 km) | e2e `listings.e2e-spec.ts` (public payload has no email/phone) | ✅ |
| Data subject rights | Art. 15–21 GDPR | Yes | Self-service export (`/account/export`, JSON), rectification (account page), erasure (`/account/delete`, password + confirmation, listings and photos deleted; in conversations the author is anonymised so the other person keeps their own correspondence; only a pseudonymous audit entry remains), sessions overview | e2e (export + delete) | ✅ ; ❌ backup retention note (deleted data lives on in backups up to N days – stated in privacy text) |
| Processors | Art. 28 GDPR | Yes | Only hosting + email provider needed; no analytics, no CDN fonts, OSM map only on click | `deploy/`, privacy text | ❌ choose providers, sign DPAs (human decision) |
| Third-country transfer | Art. 44 ff. GDPR | Possibly (team/users in Syria) | Data stored only in EU; no Syrian processors | — | ❌ legal check: access by persons in Syria (admins/moderators) would be a transfer without adequacy → avoid or use SCCs + TIA |
| Records of processing | Art. 30 GDPR | Yes (exemption <250 staff does not apply for regular processing) | Draft content = privacy notice sections | — | ❌ operator must keep the record |
| DPO | Art. 37 GDPR, § 38 BDSG (≥20 persons regularly processing personal data) | Probably no at start | — | — | 🟡 legal check |
| Security of processing | Art. 32 GDPR | Yes | See SECURITY.md (argon2id, MFA for staff, refresh rotation, audit log, encrypted backups, TLS, rate limits) | test evidence | ✅ technical; ❌ organisational (who has access, offboarding) |
| Breach notification | Art. 33/34 GDPR | Yes | INCIDENT.md with 72 h timeline and template | INCIDENT.md | 🟡 contact of supervisory authority to fill in |
| Cookies / device storage | § 25 TDDDG (formerly TTDSG) | Yes | Only strictly necessary storage (§ 25(2) no. 2): HttpOnly login cookie, language/theme, unsent draft; no tracking → **no consent banner needed**; OSM iframe only after click | privacy text, `sw.js`, no third-party requests on load (smoke test) | ✅ – re-check if analytics are ever added |
| Service worker privacy | Art. 5(1)(c), 32 GDPR | Yes | SW never caches API data or signed (private) photo URLs; skips account/admin/message pages; all caches + listing draft deleted on logout | `public/sw.js` | ✅ |

## 3. Platform rules (Digital Services Act, Regulation (EU) 2022/2065)

Makaan24 is a hosting service and an **online platform** (stores and disseminates user listings to the public).
It is probably **not an online marketplace in the sense of Art. 30** because no distance contracts are concluded on the platform (contact only) – legal check needed.

| Topic | Source | Applies? | Implementation | Evidence | Status |
|---|---|---|---|---|---|
| Points of contact for authorities and users | Art. 11, 12 | Yes | `/melden/` + contact form topic "Behörden (DSA)", languages de/en/ar | `legal/*.ts` dsa | 🟡 needs operator email |
| Legal representative in EU | Art. 13 | Only if operator outside EU | — | — | ⚪ if operator is established in Germany |
| Terms incl. moderation | Art. 14 | Yes | `/agb/` + `/inseratsregeln/` | legal pages | 🟡 lawyer review |
| Transparency report | Art. 15, 24 | Yes; **micro/small enterprises exempt** from Art. 15 (Art. 19) | Admin `/admin/transparency` aggregates reports, decisions, median time | e2e | ✅ data available |
| Notice & action, anonymous reports, confirmation | Art. 16 | Yes | `POST /api/reports` without account, tracking code, status lookup, categories incl. illegal content | e2e `trust.e2e-spec.ts`, smoke step "anonymous report" | ✅ |
| Statement of reasons | Art. 17 | Yes | Every staff decision requires a reason; user is notified (in-app + email) | e2e | ✅ ; ❌ submission to EU transparency DB (Art. 24(5)) – **not required for micro/small enterprises (Art. 19)**, check |
| Criminal offences notification | Art. 18 | Yes | INCIDENT.md: report threats to life/safety to police/BKA | INCIDENT.md | 🟡 process only |
| Internal complaint handling (appeals), human decision | Art. 20 | Yes unless Art. 19 exemption | `POST /api/appeals` within 6 months, decided by staff, never automated | e2e | ✅ (implemented although probably exempt) |
| Out-of-court dispute settlement info | Art. 21 | Yes unless Art. 19 | Mentioned in terms | — | 🟡 |
| Trusted flaggers, repeat-abuse measures | Art. 22, 23 | Art. 23 unless Art. 19 | Account suspension with reason; abuse limits | e2e | ✅ |
| Dark patterns, ads, recommender systems | Art. 25–27 | Unless Art. 19 | No dark patterns, no ads, no personalised ranking | UI | ✅ |
| Minors | Art. 28 | Unless Art. 19 | Service is for adults (contracts); no profiling | terms | 🟡 add age statement after legal check |
| Marketplace traceability (KYBC) | Art. 30–32 | Only if marketplace | Agencies verified manually anyway | — | ⚪ legal check |

**Art. 19 exemption**: applies to micro and small enterprises (< 50 employees and ≤ € 10 M turnover/balance) for Art. 20–28 except Art. 24(3). It ends 12 months after growing out of that size. Most features were implemented anyway.

## 4. Real-estate specific rules (Germany)

| Topic | Source | Applies? | Implementation | Evidence | Status |
|---|---|---|---|---|---|
| Energy certificate data in property ads | **§ 87 GEG** – since 2026 the provision is listed in the **Gebäudemodernisierungsgesetz (GModG)**, same five items: certificate type, energy value, main energy carrier, construction year, efficiency class (if stated) | Yes, for sale/rent ads of buildings/units when a certificate exists | Fields + validation: German residential listings need certificate type; DEMAND/CONSUMPTION need value, carrier, construction year. Offices/commercial: certificate type; DEMAND/CONSUMPTION need heat value, electricity value and carrier. Shown on the listing page | e2e (publish blocked without data, incl. non-residential test), smoke screenshots `03`, `04` | ✅ residential and non-residential: for offices/commercial buildings heat and electricity values are required separately (`energyValue` = heat, `energyValueElectricity`), construction year/efficiency class only for residential |
| Broker information in rental ads | § 6 WoVermRG; **Bestellerprinzip** § 2(1a) WoVermRG | Yes for broker listings | Agency listings show provider + commission field; rules text; RENT requires service charges and deposit | rules page, e2e | 🟡 legal check: "Nebenleistungen" wording |
| Commission split for sale of homes | §§ 656a–656d BGB | Yes for broker sale listings | Commission text field required for DE sale listings | e2e | 🟡 no automatic check of the 50/50 rule – policy + moderation |
| Broker licence | § 34c GewO | For agencies | Agency profile field + verification | admin | 🟡 manual |
| **Platform is not a broker** | § 34c GewO, WoVermRG | — | Terms § 1 state Makaan24 is not a broker and not a party; no commission taken | `legal/*.ts` | ✅ (do not claim otherwise in marketing) |
| Anti-discrimination | AGG §§ 19, 21 (housing) | Yes (advertisers); platform as host | Rules forbid discriminatory wording; report category "discrimination"; staff moderation | rules page | ✅ policy; 🟡 no automatic text filter for discriminatory phrases (risk flag `suspicious_text` partly) |
| Price indication | PAngV § 3, § 4 (total price incl. mandatory extras) | Yes | DE rentals show base rent + service charges + heating = total rent; sale price incl. currency | listing page | ✅ |
| Misleading ads | UWG §§ 5, 5a | Yes | Required fields, duplicate detection, risk flags, reporting | e2e | ✅ |

## 5. Consumer law and accessibility

| Topic | Source | Applies? | Implementation | Evidence | Status |
|---|---|---|---|---|---|
| Online dispute resolution link | Reg. 524/2013 – **ODR platform shut down 20.07.2025** (Reg. 2024/3228) | No longer | No ODR link (removed) | terms § 8 | ✅ |
| Consumer arbitration statement | § 36 VSBG (only if > 10 employees or if participating) | Probably no at start | Statement placeholder in terms | — | 🟡 decide |
| Accessibility | **BFSG** (from 28.06.2025) – e-commerce services to consumers; **micro-enterprise exemption** for services (< 10 employees and ≤ € 2 M) | Unclear: free classifieds without contract conclusion may not be "e-commerce" | WCAG 2.2 AA aimed: skip link, labels, focus, contrast, RTL, keyboard; axe-core: **0 serious/critical violations** on 8 pages (de/ar, desktop/mobile) | `browser-smoke.txt`, screenshots | 🟡 accessibility statement published; legal check of applicability; manual screen-reader test pending |
| Paid features / payments | BGB §§ 312 ff. (withdrawal), PSD2, GwG | Only when payments go live | Sandbox only, `FEATURE_PAYMENTS` refused in staging/production | e2e payments | ⚪ for launch |

## 6. Syria

| Topic | Note | Status |
|---|---|---|
| Sanctions / export control | EU restrictive measures against Syria (Reg. 36/2012, largely eased 2025) and US rules – free classifieds and messaging are generally low risk, but payments, hosting choices and listed persons must be checked (sanctions screening of agencies) | ❌ legal check before accepting Syrian agencies or any payment |
| Local law | Syrian real-estate advertising rules not researched | ❌ |
| Data location | Data stays in the EU | ✅ |

## Open legal questions (for the lawyer)

1. Is Makaan24 an "online marketplace" (DSA Art. 30) or only an online platform?
2. Does BFSG apply to a free classifieds portal, and does the micro-enterprise exemption apply?
3. Wording of liability clause and the "Nebenleistungen" for WoVermRG § 6.
4. Admin/moderator access from outside the EU (Syria) – permissible setup?
5. Retention periods for reports, logs and backups.
6. Requirement for a DPO and VSBG statement.
7. Non-residential energy data is implemented (heat + electricity separately) – please confirm the field labels match the certificate wording.

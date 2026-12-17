# Incident response

## Severity
- **S1** data breach suspected, admin account compromised, site down > 30 min, fraud wave.
- **S2** feature broken for many users, mail not delivered, spam wave.
- **S3** minor bug.

## First hour (S1)
1. Note the time you learned about it (GDPR clock starts at awareness).
2. Contain: suspend affected accounts (`/admin` → users), `logout-all` for affected users, rotate `JWT_SECRET` (invalidates all access tokens), rotate `MEDIA_SIGNING_KEY` (invalidates signed photo URLs), block abusive IPs at the firewall, set `LISTING_REVIEW=all`.
3. Preserve evidence: `docker compose logs > incident-<date>.log`, export audit log, take a backup (do not overwrite older ones).
4. Communicate internally; one person leads.

## Within 72 hours (personal data breach)
- Assess risk for users (Art. 33 GDPR). If a risk is likely: notify the supervisory authority of the operator's federal state ([fill in: authority + online form]) within 72 h.
- If high risk: inform affected users without undue delay (Art. 34) – clear language, what happened, what they should do (change password, watch for phishing).
- Document every breach, also those not notified (Art. 33(5)).

## Illegal content / threats
- Threat to life or safety of a person (DSA Art. 18): inform the police / BKA immediately with all available information.
- Child sexual abuse material: do not download or forward; remove, preserve via the platform only, report to police / jugendschutz.net.

## After
Post-mortem within 5 working days: timeline, cause, fix, follow-ups in the issue tracker.

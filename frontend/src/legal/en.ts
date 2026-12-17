import type { LegalTexts } from './types';

/** English translation. The German version is legally binding. */
const en: LegalTexts = {
  privacy: {
    title: 'Privacy policy',
    draft: 'Draft – must be reviewed by a lawyer before the public launch. The German version is binding.',
    sections: [
      { h: '1. Controller', p: ['The operator named in the imprint is responsible for data processing. Contact: see imprint or the contact form (topic “Data protection request”).', 'A data protection officer is currently [not appointed / appointed: name, contact]. Whether an appointment is required (Art. 37 GDPR, § 38 BDSG) must be checked before launch.'] },
      { h: '2. What we process and why', p: [
        'Account: name, email address, password (only as an argon2id hash), optional private and public phone number, language. Purpose: providing the account. Legal basis: Art. 6(1)(b) GDPR (contract).',
        'Listings: content, prices, location (postal code, district, city; exact address public only on request), photos, energy certificate data. Photos are re-encoded on upload; metadata such as location (EXIF/GPS) is removed. Legal basis: Art. 6(1)(b) GDPR; for mandatory legal information Art. 6(1)(c) GDPR.',
        'Messages between users: content, time, participants. Purpose: contact without disclosing email or phone number. Legal basis: Art. 6(1)(b) GDPR.',
        'Security: session data (shortened browser/device type, times), log of security-relevant actions without IP addresses. Purpose: preventing abuse. Legal basis: Art. 6(1)(f) GDPR (legitimate interest in secure operation).',
        'Reports, appeals, contact requests: the information you provide. Purpose: handling under the Digital Services Act and replying. Legal basis: Art. 6(1)(c) and (f) GDPR.',
        'View statistics: only aggregated daily counters per listing, without IP address, user identifier or cookies.',
      ] },
      { h: '3. Cookies and storage on your device', p: [
        'We use no tracking or advertising cookies and no analytics tools, so there is no cookie banner.',
        'Strictly necessary (§ 25(2) no. 2 TDDDG): one HttpOnly login cookie (m24_rt); in local storage your language, colour scheme and an unsaved listing draft. In the app the login token is kept in the device’s secure storage (Keychain/Keystore).',
        'Fonts are served from our own server, not from Google.',
        'Maps: an OpenStreetMap map is loaded only when you click “Show map”. Your IP address is then transmitted to the OpenStreetMap Foundation (United Kingdom), for which an EU adequacy decision exists.',
      ] },
      { h: '4. Recipients and processors', p: [
        'Hosting: [hosting provider, seat, EU server location] – data processing agreement under Art. 28 GDPR required.',
        'Email delivery: [email provider, seat] – data processing agreement required.',
        'Other users see the content you publish. Your email address and private phone number are never shown to other users.',
        'Access from third countries: the platform also serves users in Syria. Data is stored only on servers in the EU; staff outside the EU [do not access it / access it only with appropriate safeguards under Art. 44 et seq. GDPR].',
      ] },
      { h: '5. Retention', p: [
        'Account data: until the account is deleted. Listings: until deleted; expired listings stay in your account until you delete them.',
        'Sessions: at most 30 days. Confirmation and reset links: 30 minutes to 24 hours, then unusable.',
        'Backups: kept encrypted for [14/30] days and then overwritten; deleted data disappears from backups at the latest then.',
        'Reports and moderation decisions: [e.g. 3 years] as evidence under the DSA.',
      ] },
      { h: '6. Your rights', p: [
        'You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction (Art. 18), data portability (Art. 20) and objection (Art. 21 GDPR).',
        'You can exercise many rights directly in your account: download your data (Account › Security & privacy), change details, delete the account. For anything else use the contact form; we reply within one month.',
        'You can complain to a data protection supervisory authority, e.g. the authority responsible for the operator’s seat [name of the state authority].',
      ] },
      { h: '7. Security', p: ['Connections are TLS-encrypted. Passwords are stored with argon2id, two-factor keys encrypted. Staff accounts must use two-factor authentication. No system is perfectly secure; we report security incidents under Art. 33/34 GDPR.'] },
    ],
  },
  terms: {
    title: 'Terms of use',
    draft: 'Draft – must be reviewed by a lawyer before the public launch. The German version is binding.',
    sections: [
      { h: '1. Service', p: ['Makaan24 is a platform where users publish property listings and contact advertisers. Makaan24 is not a broker, does not arrange contracts, does not take payments for property transactions and is not a party to agreements between users.', 'Use is free for private persons. Paid extras are currently not available.'] },
      { h: '2. Account', p: ['Publishing listings and messages requires an account with a confirmed email address. Keep your login details secret. Commercial advertisers must create an agency profile with complete provider information.'] },
      { h: '3. Advertiser obligations', p: ['Listings must be true, current and complete and follow the listing rules. Mandatory legal information (e.g. energy certificate under § 87 GModG/GEG, rent and service charges, commission) must be provided.', 'Only upload photos you have the rights to, and do not show people without their consent.', 'Discriminatory content (e.g. under the German General Equal Treatment Act), fraud attempts and demands for advance payment before a viewing are prohibited.'] },
      { h: '4. Moderation, reports and appeals', p: ['Listings are checked automatically for risk signals; suspicious listings are reviewed by a person before publication. Anyone can report content (also without an account). If we restrict your content you receive a statement of reasons and can appeal within six months; appeals are decided by a person.', 'Measures depend on severity: notice, rejection or removal of a listing, temporary or permanent account suspension.'] },
      { h: '5. Ranking', p: ['Search results are sorted by the order you choose (default: newest first; alternatively price or area). There are no personalised recommendations. Paid placements are labelled “Ad” and never change the order of normal results.'] },
      { h: '6. Term and termination', p: ['Listings are online for 60 days and can be renewed. You can delete your account at any time. We may terminate use in case of serious or repeated violations.'] },
      { h: '7. Liability', p: ['[Liability clause to be drafted by a lawyer.] Advertisers are responsible for their own content.'] },
      { h: '8. Dispute resolution', p: ['The EU online dispute resolution platform was discontinued on 20 July 2025. We are [neither willing nor obliged / willing: name of body] to take part in consumer arbitration (statement under § 36 VSBG to be checked).'] },
    ],
  },
  policy: {
    title: 'Listing rules',
    draft: 'These rules apply to all listings and messages.',
    sections: [
      { h: 'Honest information', p: ['Only real, available properties. Price, area, location and photos must be correct. No bait offers, no duplicate listings.'] },
      { h: 'No discrimination', p: ['Listings must not exclude anyone because of origin, skin colour, religion, sex, disability, age or sexual identity (cf. German General Equal Treatment Act). Phrases such as “Germans only” or “no foreigners” are prohibited.'] },
      { h: 'Fraud protection', p: ['Prohibited: demanding advance payment, deposits or fees before a viewing and contract, payments via cash transfer services or crypto currencies, links to external payment pages. Do not share ID copies before a viewing.'] },
      { h: 'Commercial advertisers', p: ['Brokers and other commercial advertisers must be identifiable as such and provide mandatory information (e.g. licence under § 34c GewO). Rental agents must state the rent and separately charged extras (§ 6 WoVermRG); for rental flats the “principal pays” rule applies.'] },
      { h: 'Photos and third-party rights', p: ['Only your own photos or photos you may use. No recognisable people, licence plates or private documents.'] },
    ],
  },
  accessibility: {
    title: 'Accessibility statement',
    draft: 'Status: self-assessment, not audited by a third party.',
    sections: [
      { h: 'Goal', p: ['We want Makaan24 to be usable by everyone and follow WCAG 2.2 level AA.'] },
      { h: 'Implementation', p: ['Keyboard operation, visible focus, skip link, labels for all form fields, error messages at the field, sufficient contrast, right-to-left support, scalable text, alternative texts for photos.'] },
      { h: 'Known limitations', p: ['User-uploaded photos have no individual image descriptions. The optional OpenStreetMap map is not fully accessible; all location details are also available as text. Testing with screen readers on all platforms is still pending.'] },
      { h: 'Report a barrier', p: ['Report barriers via the contact form (topic “Accessibility barrier”). We usually reply within two weeks.'] },
      { h: 'Legal framework', p: ['Whether and to what extent the German Accessibility Strengthening Act (BFSG) applies to this platform (including the micro-enterprise exemption) will be checked before launch. Competent market surveillance authority: [to be added after review].'] },
    ],
  },
  dsa: {
    title: 'Report content & points of contact (DSA)',
    draft: 'Information under Regulation (EU) 2022/2065 (Digital Services Act).',
    sections: [
      { h: 'Report without an account', p: ['Anyone can report content they consider illegal or against our rules – via “Report listing” on every listing or the form below. You immediately receive a reference code as confirmation of receipt and can use it to check the status.'] },
      { h: 'Decision and reasons', p: ['Every report is reviewed by a person. Affected users receive a statement of reasons and can appeal. We make no decisions solely by automated means.'] },
      { h: 'Points of contact', p: ['Single point of contact for users and for authorities of the Member States, the Commission and the Board: the contact form (topic “Authorities (DSA)”) or the email address in the imprint. Languages: German, English, Arabic.'] },
    ],
  },
};

export default en;

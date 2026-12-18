import type { LegalTexts } from './types';

/**
 * German master texts (drafts). Must be reviewed by a German lawyer before the public launch.
 * Placeholders in [brackets] must be replaced with the real operator data; the build check fails while they exist.
 */
const de: LegalTexts = {
  privacy: {
    title: 'Datenschutzerklärung',
    draft: 'Entwurf – vor dem öffentlichen Start juristisch prüfen lassen.',
    sections: [
      { h: '1. Verantwortlicher', p: ['Verantwortlich für die Datenverarbeitung ist der im Impressum genannte Betreiber. Kontakt: siehe Impressum oder Kontaktformular (Thema „Datenschutzanfrage“).', 'Ein Datenschutzbeauftragter ist derzeit [nicht benannt / benannt: Name, Kontakt]. Ob eine Benennungspflicht besteht (Art. 37 DSGVO, § 38 BDSG), ist vor dem Start zu prüfen.'] },
      { h: '2. Welche Daten wir verarbeiten und warum', p: [
        'Konto: Name, E-Mail-Adresse, Passwort (nur als argon2id-Hash), optional private und öffentliche Telefonnummer, Sprache. Zweck: Bereitstellung des Nutzerkontos. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Vertrag).',
        'Inserate: Inhalte, Preise, Lage (PLZ, Stadtteil, Ort; genaue Adresse nur auf Wunsch öffentlich), Fotos, Energieausweisangaben. Fotos werden beim Hochladen neu kodiert; Metadaten wie Standort (EXIF/GPS) werden entfernt. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO; für gesetzliche Pflichtangaben Art. 6 Abs. 1 lit. c DSGVO.',
        'Nachrichten zwischen Nutzern: Inhalt, Zeitpunkt, Beteiligte. Zweck: Kontaktaufnahme ohne Offenlegung von E-Mail oder Telefonnummer. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.',
        'Sicherheit: Sitzungsdaten (gekürzter Browser-/Gerätetyp, Zeitpunkte), Protokoll sicherheitsrelevanter Aktionen ohne IP-Adressen. Zweck: Schutz vor Missbrauch. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einem sicheren Betrieb).',
        'Meldungen, Widersprüche, Kontaktanfragen: Angaben, die Sie selbst machen. Zweck: Bearbeitung nach dem Digital Services Act und Beantwortung. Rechtsgrundlage: Art. 6 Abs. 1 lit. c und f DSGVO.',
        'Aufrufstatistik: nur aggregierte Tageszähler je Inserat, ohne IP-Adresse, Nutzerkennung oder Cookies.',
      ] },
      { h: '3. Cookies und Speicherung auf Ihrem Gerät', p: [
        'Wir setzen keine Tracking- oder Werbe-Cookies und keine Analyse-Tools ein. Es gibt daher keinen Cookie-Banner.',
        'Unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG): ein HttpOnly-Cookie für die Anmeldung (m24_rt), im lokalen Speicher Ihre gewählte Sprache, das Farbschema und ein ungespeicherter Inseratsentwurf. In der App wird das Anmeldetoken im sicheren Speicher des Geräts (Keychain/Keystore) abgelegt.',
        'Schriftarten werden von unserem eigenen Server geladen, nicht von Google.',
        'Karten: Eine Karte von OpenStreetMap wird nur geladen, wenn Sie auf „Karte anzeigen“ klicken. Dabei wird Ihre IP-Adresse an die OpenStreetMap Foundation (Vereinigtes Königreich) übermittelt; für das Vereinigte Königreich besteht ein Angemessenheitsbeschluss der EU-Kommission.',
      ] },
      { h: '4. Empfänger und Auftragsverarbeiter', p: [
        'Hosting: [Hosting-Anbieter, Sitz, Serverstandort in der EU] – Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO erforderlich.',
        'E-Mail-Versand: [E-Mail-Dienstleister, Sitz] – Vertrag zur Auftragsverarbeitung erforderlich.',
        'Andere Nutzer sehen die von Ihnen veröffentlichten Inhalte. Ihre E-Mail-Adresse und Ihre private Telefonnummer werden anderen Nutzern nie angezeigt.',
        'Zugriffe aus Drittländern: Die Plattform richtet sich auch an Nutzer in Syrien. Daten werden ausschließlich auf Servern in der EU gespeichert; ein Zugriff von Personal außerhalb der EU findet [nicht statt / nur auf Grundlage geeigneter Garantien nach Art. 44 ff. DSGVO statt].',
      ] },
      { h: '5. Speicherdauer', p: [
        'Kontodaten: bis zur Löschung des Kontos. Inserate: bis zur Löschung; abgelaufene Inserate bleiben in Ihrem Konto, bis Sie sie löschen.',
        'Sitzungen: höchstens 30 Tage. Bestätigungs- und Rücksetzlinks: 30 Minuten bis 24 Stunden, danach unbrauchbar.',
        'Sicherungen: werden verschlüsselt [14/30] Tage aufbewahrt und dann überschrieben; gelöschte Daten verschwinden spätestens dann auch aus den Sicherungen.',
        'Meldungen und Moderationsentscheidungen: [z. B. 3 Jahre] zur Nachweisführung nach dem DSA.',
      ] },
      { h: '6. Ihre Rechte', p: [
        'Sie haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21 DSGVO).',
        'Viele Rechte können Sie direkt im Konto ausüben: Daten herunterladen (Konto › Sicherheit & Datenschutz), Angaben ändern, Konto löschen. Für alles Weitere nutzen Sie das Kontaktformular; wir antworten innerhalb eines Monats.',
        'Sie können sich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. bei der für den Sitz des Betreibers zuständigen Behörde [Name der Landesdatenschutzbehörde].',
      ] },
      { h: '7. Sicherheit', p: ['Verbindungen sind TLS-verschlüsselt. Passwörter werden mit argon2id gespeichert, Zwei-Faktor-Schlüssel verschlüsselt. Mitarbeiterkonten müssen die Zwei-Faktor-Authentifizierung nutzen. Kein System ist vollkommen sicher; Sicherheitsvorfälle melden wir nach Art. 33/34 DSGVO.'] },
    ],
  },
  terms: {
    title: 'Nutzungsbedingungen',
    draft: 'Entwurf – vor dem öffentlichen Start juristisch prüfen lassen.',
    sections: [
      { h: '1. Leistung', p: ['Makaan24 ist eine Plattform, auf der Nutzer Immobilienanzeigen veröffentlichen und Anbieter kontaktieren können. Makaan24 ist kein Makler, vermittelt keine Verträge, nimmt keine Zahlungen für Immobiliengeschäfte entgegen und ist nicht Vertragspartei zwischen Nutzern.', 'Die Nutzung ist für Privatpersonen kostenlos. Bezahlte Zusatzleistungen sind derzeit nicht verfügbar.'] },
      { h: '2. Konto', p: ['Für das Veröffentlichen von Inseraten und Nachrichten ist ein Konto mit bestätigter E-Mail-Adresse nötig. Zugangsdaten sind geheim zu halten. Gewerbliche Anbieter müssen ein Maklerprofil mit vollständiger Anbieterkennzeichnung anlegen.'] },
      { h: '3. Pflichten der Inserenten', p: ['Inserate müssen wahr, aktuell und vollständig sein und den Inseratsregeln entsprechen. Gesetzliche Pflichtangaben (z. B. Energieausweis nach § 87 GModG/GEG, Miete und Nebenkosten, Provision) sind anzugeben.', 'Sie dürfen nur Fotos hochladen, an denen Sie die Rechte haben, und keine Personen ohne deren Einwilligung zeigen.', 'Diskriminierende Inhalte (z. B. nach dem AGG), Betrugsversuche und Vorkasse-Forderungen vor Besichtigung sind verboten.'] },
      { h: '4. Moderation, Meldungen und Widerspruch', p: ['Inserate werden automatisch auf Risikohinweise geprüft; auffällige Inserate prüft ein Mensch vor der Veröffentlichung. Jede Person kann Inhalte melden (auch ohne Konto). Bei Einschränkungen erhalten Sie eine Begründung und können innerhalb von sechs Monaten Widerspruch einlegen; über Widersprüche entscheidet ein Mensch.', 'Maßnahmen sind je nach Schwere: Hinweis, Ablehnung oder Entfernung eines Inserats, vorübergehende oder dauerhafte Sperrung des Kontos.'] },
      { h: '5. Ranking', p: ['Suchergebnisse werden nach der von Ihnen gewählten Reihenfolge sortiert (Standard: neueste zuerst; alternativ Preis oder Fläche). Es gibt keine personalisierten Empfehlungen. Bezahlte Platzierungen sind als „Anzeige“ gekennzeichnet und verändern die Reihenfolge der normalen Ergebnisse nicht.'] },
      { h: '6. Laufzeit und Kündigung', p: ['Inserate sind 60 Tage online und können verlängert werden. Sie können Ihr Konto jederzeit selbst löschen. Wir können das Nutzungsverhältnis bei schweren oder wiederholten Verstößen kündigen.'] },
      { h: '7. Haftung', p: ['[Haftungsregelung durch Anwalt formulieren lassen.] Für Inhalte der Inserenten sind diese selbst verantwortlich.'] },
      { h: '8. Streitbeilegung', p: ['Die EU-Plattform zur Online-Streitbeilegung wurde am 20.07.2025 eingestellt. Zur Teilnahme an einem Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle sind wir [nicht bereit und nicht verpflichtet / bereit: Name der Stelle] (Angabe nach § 36 VSBG prüfen).'] },
    ],
  },
  policy: {
    title: 'Inseratsregeln',
    draft: 'Diese Regeln gelten für alle Inserate und Nachrichten.',
    sections: [
      { h: 'Ehrliche Angaben', p: ['Nur echte, verfügbare Immobilien. Preis, Fläche, Lage und Fotos müssen stimmen. Keine Lockangebote, keine Doppelinserate.'] },
      { h: 'Keine Diskriminierung', p: ['Inserate dürfen niemanden wegen Herkunft, Hautfarbe, Religion, Geschlecht, Behinderung, Alter oder sexueller Identität ausschließen (vgl. Allgemeines Gleichbehandlungsgesetz). Formulierungen wie „nur für Deutsche“ oder „keine Ausländer“ sind verboten.'] },
      { h: 'Schutz vor Betrug', p: ['Verboten sind Forderungen nach Vorkasse, Kaution oder Gebühren vor Besichtigung und Vertragsschluss, Zahlungen über Bargeld-Transferdienste oder Kryptowährungen sowie Links zu fremden Zahlungsseiten. Teilen Sie keine Ausweiskopien vor der Besichtigung.'] },
      { h: 'Gewerbliche Anbieter', p: ['Makler und andere gewerbliche Anbieter müssen als solche erkennbar sein und ihre Pflichtangaben machen (z. B. Erlaubnis nach § 34c GewO). Wohnungsvermittler müssen bei Mietinseraten die Miete und gesondert berechnete Nebenleistungen angeben (§ 6 WoVermRG); für Mietwohnungen gilt das Bestellerprinzip.'] },
      { h: 'Fotos und Rechte Dritter', p: ['Nur eigene Fotos oder Fotos mit Nutzungsrecht. Keine erkennbaren Personen, Kennzeichen oder privaten Dokumente.'] },
    ],
  },
  accessibility: {
    title: 'Erklärung zur Barrierefreiheit',
    draft: 'Stand: Selbstbewertung, nicht durch Dritte geprüft.',
    sections: [
      { h: 'Ziel', p: ['Wir möchten, dass Makaan24 für alle nutzbar ist, und orientieren uns an den WCAG 2.2, Konformitätsstufe AA.'] },
      { h: 'Umsetzung', p: ['Tastaturbedienung, sichtbarer Fokus, Sprunglink zum Inhalt, Beschriftungen für alle Formularfelder, Fehlermeldungen am Feld, ausreichende Kontraste, Unterstützung von Rechts-nach-links-Schrift, skalierbare Schrift, Alternativtexte für Fotos.'] },
      { h: 'Bekannte Einschränkungen', p: ['Von Nutzern hochgeladene Fotos haben keine individuellen Bildbeschreibungen. Die optionale Karte von OpenStreetMap ist nicht vollständig barrierefrei; alle Ortsangaben stehen zusätzlich als Text zur Verfügung. Eine Prüfung mit Screenreadern auf allen Plattformen steht noch aus.'] },
      { h: 'Barriere melden', p: ['Melden Sie Barrieren über das Kontaktformular (Thema „Barriere melden“). Wir antworten in der Regel innerhalb von zwei Wochen.'] },
      { h: 'Rechtlicher Rahmen', p: ['Ob und in welchem Umfang das Barrierefreiheitsstärkungsgesetz (BFSG) für diese Plattform gilt (u. a. Ausnahme für Kleinstunternehmen), wird vor dem öffentlichen Start rechtlich geprüft. Zuständige Marktüberwachungsbehörde: [nach Prüfung eintragen].'] },
    ],
  },
  dsa: {
    title: 'Inhalte melden & Kontaktstellen (DSA)',
    draft: 'Informationen nach der Verordnung (EU) 2022/2065 (Digital Services Act).',
    sections: [
      { h: 'Melden ohne Konto', p: ['Jede Person kann Inhalte melden, die sie für rechtswidrig oder regelwidrig hält – über „Inserat melden“ auf jedem Inserat oder das Formular unten. Sie erhalten sofort ein Aktenzeichen als Eingangsbestätigung und können damit den Stand abfragen.'] },
      { h: 'Entscheidung und Begründung', p: ['Jede Meldung wird von einem Menschen geprüft. Betroffene Nutzer erhalten eine Begründung der Entscheidung und können Widerspruch einlegen. Wir treffen keine Entscheidungen ausschließlich automatisiert.'] },
      { h: 'Kontaktstellen', p: ['Zentrale Kontaktstelle für Nutzer und für Behörden der Mitgliedstaaten, der Kommission und des Gremiums: das Kontaktformular (Thema „Behörden (DSA)“) bzw. die im Impressum genannte E-Mail-Adresse. Sprachen: Deutsch, Englisch, Arabisch.'] },
    ],
  },
};

export default de;

# OpenNews bei Google Play

Name in beiden Sprachen **OpenNews**. Kategorie **Nachrichten & Zeitschriften**.
Das Android-Paket heißt `io.opennews.app`. Die App ist kostenlos.

## Deutsch (Deutschland)

**Kurzbeschreibung**

> Nachrichten aus deinen Quellen. Als Tagesüberblick oder chronologisch.

**Vollständige Beschreibung**

OpenNews bündelt Nachrichten aus deinen gewählten Quellen – ohne Werbung, ohne Konto und ohne Tracking.

HIGHLIGHTS
• Drei klare Ansichten: „Heute“ für wichtige Meldungen, „Für dich“ mit erklärbarem Ranking und „Neueste“ chronologisch
• „Fertig für heute“-Tagesausgabe (3 / 5 / 10 Min. inkl. Hör-Ausgabe), „Seit du weg warst“-Rückblick und Story folgen
• Story-Vergleich mit allen Quellen, Zeitachse, ehrlicher Schlagzeile, Quellen-Transparenz und „Frei lesbar“-Fokus
• Ruhemodus, Benachrichtigungsbudget (Standard max. 3/Tag, Ruhezeiten), 16 regionale Starterpakete und Teilen an OpenNews
• Eigene Quellen & RSS-Feeds hinzufügen sowie Abos per OPML importieren und exportieren
• Ruhige Artikelansicht mit optionalem Volltext-Abruf pro Quelle, Tracking-freien Links, Bild-Karten und Link zum Original
• Scrollbarer Nachrichtenfeed als Android-Widget mit eigenen Filtern und Layouts
• Optionale Vor-Ort-Übersetzung englischer Artikel und frei konfigurierbare KI-Funktionen mit eigenem Schlüssel (belegt & als „KI-generiert“ markiert)

DATENSCHUTZ IM FOKUS
Deine Quellenauswahl, Lesezeichen, dein Leseverlauf und die Personalisierung bleiben auf deinem Gerät. Für den Einstieg ist kein Konto nötig.

OpenNews ist Open Source (AGPL-3.0-or-later). Quellcode und Drittlizenzen: https://github.com/mixxermannipro/OpenNews/blob/main/THIRD_PARTY_NOTICES.md

## English

**Short description**

> News from your sources, in a daily briefing or in chronological order.

**Full description**

OpenNews brings together news from the sources you follow — with no ads, no account and no tracking.

HIGHLIGHTS
• Three clear views: "Today" for key stories, "For you" with explainable ranking, and "Latest" in chronological order
• "All caught up" daily edition (3 / 5 / 10 min including audio chapters), "Since you were away" summary, and follow-a-story tracking
• Story overview with all sources, timeline, honest headline selection, ownership transparency, and free-to-read focus
• Calm mode, notification budget (default max 3/day, quiet hours), 16 German regional starter packs, and Share-to-OpenNews
• Discover topics and publishers, add your own RSS feeds, and import or export OPML lists
• Clean article reader with optional per-source full-text loading, tracking-free links, image cards, and direct link to the original
• Scrollable Android home screen news widget with its own filters and layouts
• Optional on-device translation for English articles and bring-your-own-key AI tools (cited & labelled "AI-generated")

PRIVACY FIRST
Your selected sources, bookmarks, reading history and personalisation stay on your device. No account is required to start reading.

OpenNews is open source (AGPL-3.0-or-later). Source code and third-party licenses: https://github.com/mixxermannipro/OpenNews/blob/main/THIRD_PARTY_NOTICES.md

## Datensicherheit (Play Console) – ausgefüllte Angaben (Issue #274)

Stand: 27. Dezember 2026. Grundlage ist die Datenschutzerklärung (Version 1.1, `docs/legal/datenschutz.md`). Nur angeben, was die App/die eingebundenen SDKs wirklich tun:

| Play-Kategorie | Erfasst? | Details (wahrheitsgemäß ausfüllen) |
| --- | --- | --- |
| Persönliche Daten (Name, Adresse, E-Mail, Telefon) | **Nein** | Kein Konto, keine Registrierung. Support läuft nur über vom Nutzer selbst gesendete Nachrichten außerhalb des Formulars. |
| Standort | **Nein** | Kein GPS/Standortzugriff. Die Region ist eine manuelle Einstellung und bleibt auf dem Gerät. |
| Finanzielle Daten | **Nein** | Keine Zahlungsdaten. Vom Nutzer hinterlegte KI-Schlüssel sind dessen eigene Anbieter-Schlüssel, werden auf Android im Keystore und im Web nur flüchtig in `sessionStorage` bzw. passphrase-verschlüsselt im WebCrypto-Tresor (`opennews_web_secret_vault_v1`) gespeichert und nie an OpenNews gesendet (im Web nur kurz durch den eigenen Server des Nutzers gereicht, nicht gespeichert). |
| Gesundheit, Nachrichten* (Inhalte) | **Nein** (als Erfassung) | Gelesene Artikel, Verlauf und Interessen bleiben auf dem Gerät (lokale Personalisierung). Sie werden nicht an OpenNews übertragen. (*Google-Kategorien „Web browsing"/„App activity" werden dadurch nicht erfasst, solange nichts off-device geht.) |
| Fotos/Videos/Dateien | **Nein** (außer Nutzer-Aktionen) | Keine Erfassung. Nutzer gewählte Backup-/OPML-Dateien bleiben lokal bzw. gehen nur an den vom Nutzer gewählten Ort. |
| Audio-Dateien / Sprachdaten | **Geteilt, nutzerinitiiert** | Nur wenn der Nutzer Cloud-Vorlesen mit eigenem Schlüssel einrichtet und abspielt: Der vorzulesende Text geht an den gewählten TTS-Anbieter (Google/OpenAI/ElevenLabs/eigener Endpunkt) bzw. im Web kurz über den OpenNews-Server (keine Speicherung). Zweck: App-Funktionalität. Verschlüsselt übertragen (HTTPS, außer nutzergewählter HTTP-Endpunkt). |
| Nachrichten / Nutzerinhalte (KI) | **Geteilt, nutzerinitiiert** | Nur mit Einrichtung eines KI-Anbieters und ausdrücklichem Klick: Artikeltext-Auszüge (bis ca. 6.000 Zeichen, „Frage an den Artikel/die Story“ bis ca. 12.000 bzw. Cluster-Überschriften/-Kurztexte) plus ggf. die Nutzerfrage gehen an den gewählten Anbieter (Google/OpenAI/Anthropic/Mistral/OpenRouter/eigener Endpunkt) bzw. im Web kurz über den OpenNews-Server (keine Speicherung). Antworten sind sichtbar als „KI-generiert“ markiert. Zweck: App-Funktionalität. |
| Geräte- oder andere IDs | **Durch Google-SDK möglich** | Google ML Kit (optionale Übersetzung/On-Device-Zusammenfassung) kann installationsbezogene Kennungen und technische Diagnosedaten an Google übermitteln, wenn die optionalen Funktionen genutzt werden (s. ML-Kit-Offenlegung). Firebase Messaging ist im Auslieferungsstand deaktiviert (kein Auto-Init, keine Sammlung, kein `google-services.json`, keine Analytics/ADID/SSAID; optionales FCM-Topic hinter `VITE_FCM_TOPIC_PUSH=false`) – keine Erfassung darüber. |
| Diagnose | **Optional, nutzerinitiiert** | Nur wenn der Nutzer die freiwillige Fehlerdiagnose aktiviert und sendet: Fehlerart + auf Stunden gerundete Zeit (keine IP, keine URL, keine Inhalte). Server-seitig höchstens 30 Tage. ML-Kit-Diagnose siehe oben. |
| Internet-Aktivität (Feed-Abruf) | **Technisch sichtbar für Empfänger** | Auf Android ruft das Gerät Feeds/Medien direkt beim jeweiligen Anbieter ab – der Anbieter sieht die IP-Adresse (normale HTTP-Anfrage, kein OpenNews-Tracking). Im Web übernimmt das der OpenNews-Server des Nutzers/Betreibers (sieht IP + Quellen-URLs, speichert sie nicht). Ein optionaler öffentlicher Story-Pool (`pool.json`, nur Titel/Link/Quelle/Zeit/Paywall) ist im Produktivbetrieb bis zur Rechtsprüfung aus; Android würde ihn direkt von GitHub laden. |
| Datenverschlüsselung bei Übertragung | **Ja** (HTTPS), außer nutzergewählte HTTP-Quellen/Endpunkte | Feed-Quellen können vom Nutzer als HTTP eingetragen sein; das ist Nutzerentscheidung. |
| Löschung von Daten | **Ja** | Alle Nutzerdaten liegen lokal und sind in der App bzw. den Android-Einstellungen löschbar. Server-seitig speichert OpenNews keine Nutzerdaten außer optionalen Diagnose-Zählern (max. 30 Tage). |
| Unabhängige Sicherheitsprüfung | **Nein** | Keine externe Prüfung behauptet. |

Hinweis fürs Formular: „Geteilt" bedeutet hier immer: nur an den vom Nutzer gewählten/vom Nutzer aufgerufenen Empfänger, nie zu Werbung, nie Verkauf, nie Tracking. Die Erklärung „Daten werden nicht zu Tracking-Zwecken gesammelt" ist zutreffend.

## Grafik und Telefon-Screenshots

- App-Symbol: [bestehendes OpenNews-Symbol](../../public/pwa-512x512.png) in
  512 × 512 px. Grafikdatei vor Upload gegen die Store-Vorschau prüfen.
- [Feature-Grafik](assets/feature-graphic.png): 1024 × 500 px,
  PNG ohne Transparenz. Für beide Sprachen verwendbar.
- Aktuelle Telefon-Aufnahmen (1080 × 1920 px, PNG) liegen unter
  `docs/store/assets/screenshots/de-DE/` und
  `docs/store/assets/screenshots/en-US/` und werden durch
  `scripts/sync-play-listing.mjs` (Workflow `play-store-listing.yml`, Modus
  `sync`) automatisch mit den Store-Texten synchronisiert. Motive für beide
  Sprachen sind Heute/Today, Tagesausgabe/Daily Edition, Für dich/For you,
  Artikel-Reader, Entdecken/Discover und Video & Audio/Media.


[Google-Vorgaben für Grafiken](https://support.google.com/googleplay/android-developer/answer/9866151)

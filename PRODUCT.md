# OpenNews – Produktumfang (v0.7.0)

OpenNews bündelt Nachrichten aus selbst gewählten RSS-, Atom-, JSON- und Podcast-Feeds ohne Benutzerkonto, Werbung oder externes Tracking. Auswahl, Personalisierung, Lesezeichen und Einstellungen bleiben lokal auf dem Gerät.

## Kernfunktionen (v0.7.0)

Diese Module sind fester Bestandteil jeder OpenNews-Installation und lassen sich nicht aus Versehen abschalten:

- **Quellen & Starter-Pakete:** Durchsuchen und abonnieren von kuratierten Quellen, OPML-Import/Export und eigene Feed-URLs (`SourcesManager`).
- **Startseiten-Feed (`Heute`, `Für dich`, `Neueste`):** Personalisierte Sortierung lokal auf dem Gerät mit erklärbarem Ranking, Reglern für Aktualität/Vielfalt/Interessen, Ruhemodus (Regelliste zum Dämpfen belastender Themen), **Dichte-Umschalter** (`Kompakt` / `Komfortabel` / `Magazin`), Inline-**2-Minuten-Briefing** (lazy-loaded), **„Fertig für heute“**-Tagesausgabe (3 / 5 / 10 Min. inkl. Hör-Ausgabe mit Kapiteln), **„Seit du weg warst“**-Rückblick (> 8 Std.), **„Frei lesbar“**-Schalter, **Desktop-Lesespalte** mit vollständiger Tastaturbedienung und Dubletten-Clustering (`HomeView`).
- **Story-Seite & Transparenz:** Eigene Story-Ansicht (`#story-<id>`) mit allen Quellen, Zeitachse, ehrlicher Schlagzeile (rein aus vorhandenen Titeln), Quellen-Transparenz (`sourceFacts.ts` mit Primärbelegen & Blinder-Fleck-Hinweis), **Story folgen** (Ablauf nach 14 Tagen Ruhe) und **Fragen zur Story** mit Pflichtbeleg und sichtbarer „KI-generiert“-Kennzeichnung.
- **Artikel-Reader & Teilen:** Bereinigte Leseansicht, **Zero-API-Perspektivenvergleich** („So berichten N Quellen“), 1-Klick-Quellenfolge-Button, Vorlesefunktion (System-TTS), extraktive Zusammenfassung in 6 Sprachen (nur Originalsätze), Lesezeichen, Leseliste, Typografie-Modi, **Tracking-freie Links**, **PWA-Share-Target / Android-Share-Intent** in die Leseliste, teilbare **Zitat-/Artikel-Karten (PNG)** und **Opt-in-Volltextabruf pro Quelle** (`ArticleReaderModal`).
- **Lokale Personalisierung & Profile:** Gewichte pro Thema/Quelle/Schlagwort mit automatischem 21-Tage-Zerfall, 16 regionale Starterpakete für alle deutschen Bundesländer sowie Diagnose-Einblick (`Preferences`).
- **Sicherung, Sicherheit & Import:** Vollständiger Profil-Export/Import (Schema v7, inkl. gefolgter Storys, optional passphrase-verschlüsselt), WebCrypto-Tresor für optionale Web-API-Schlüssel (`opennews_web_secret_vault_v1`, nie Klartext im `localStorage`) sowie optionaler **Geräte-Abgleich ohne Cloud** im selben WLAN (`deviceSync.ts`, Standard aus).
- **Benachrichtigungsbudget:** Gemeinsame Regel-Engine für Web & Android (Standard max. 3/Tag, Ruhezeiten, 1 pro Story, Eilmeldung nur bei Kennzeichnung und ≥ 3 Verlagen; optionales FCM-Topic hinter Flag `VITE_FCM_TOPIC_PUSH`, Default aus).
- **Android-Homescreen-Widget:** Konfigurierbares Widget für `Heute`, `Für dich` und `Neueste` (`OpenNewsWidget.java`).

## Optionale Zusatzmodule

Es gibt keine Feature-Flags mehr (seit #283 durch die vereinfachten Einstellungen ersetzt). Zusatzmodule sind über ihre jeweiligen Einstellungen steuerbar – u. a. über die gewünschten Inhalts-Formate und den Schalter „Medien ausblenden":

- **Öffentlicher Story-Pool (`VITE_STORY_POOL`):** Optionale, für alle identische öffentliche Cluster-Datei (`pool.json`, nur Titel, Link, Quelle, Zeit, Paywall-Hinweis) für Story-Vergleich auch ohne Abos. Im Produktivbetrieb bis zur Rechtsprüfung standardmäßig aus.
- **Tagesüberblick & Erinnerung:** Geführtes Audio-/Lese-Briefing inklusive täglicher Android-Erinnerung.
- **Live-Nachrichtenradio:** Kuratierte Live-Streams öffentlich-rechtlicher und internationaler Sender.
- **Hochformat-Clips:** Vertikaler Video-Stream aus passenden Feed-Videos.
- **KI-Wochenrückblick:** Lokale oder BYOK-gestützte Auswertung der gelesenen Themen.
- **Cloud-Vorlesestimmen:** Optionale externe Stimmen (Google Gemini, OpenAI, Custom) zusätzlich zur Systemstimme.
- **Benachrichtigungen:** Stromsparende Android-Feed-Prüfung alle 30 oder 60 Minuten ohne zentralen Push-Server.
- **Android Auto:** Lokaler Audio-Podcast-Katalog für das Fahrzeug (wird nur angezeigt, wenn Android Auto genutzt wurde).

## Plattform-Status (Stand v0.7.0)

- **Web-App & PWA:** Aktiv gebaut, getestet und unter Cloudflare Pages betrieben.
- **Android (Capacitor 8):** Aktiv gebaut, per JUnit und Gradle getestet und signiert für Google Play vorbereitet.
- **iOS / WidgetKit:** Derzeit **nicht gebaut, nicht auf Geräten getestet und nicht verfügbar** (nur vorbereitende Entwurfsdateien in `native/ios/`, siehe [docs/platform/ios-widget.md](docs/platform/ios-widget.md)).

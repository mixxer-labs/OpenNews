<div align="center">

<img src="public/pwa-512x512.png" width="96" alt="OpenNews Logo" />

# OpenNews

**Fertig werden. Jede Story aus vielen Quellen sehen. Niemanden tracken.**

Open-Source-Nachrichten-App für Web (PWA) und Android — lokal personalisiert, ohne Konto, ohne Werbung und ohne Tracking.

![Version](https://img.shields.io/badge/version-0.7.0-blue?style=flat-square)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?style=flat-square&logo=capacitor&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

</div>

---

## Warum OpenNews?

- **Fertig für heute:** Endliche Morgen- und Abendausgabe (3/5/10 Min. bzw. 5/8/15 Storys) mit klarem Ende — kein Endlos-Scroll. Dazu **„Seit du weg warst“** nach > 8 h Pause, **Hör-Ausgabe** mit Kapiteln und ein ruhiger **Ruhemodus**.
- **Eine Story, viele Quellen:** Dubletten-Clustering, Perspektivenvergleich und Story-Detailansicht (`#story-<id>`) zählen Verlage statt Feeds, markieren gleiche Agenturtexte, zeigen die sachlichste vorhandene Schlagzeile, Paywall-Hinweise mit freien Alternativen, belegte Quellen-Fakten und blinde Flecken.
- **Erklärbares Ranking & Kontrolle:** „Warum sehe ich das?“ mit Reglern für Aktualität, Vielfalt und Interessen, sofortigem „Weniger davon“ sowie nachverfolgbaren Stories (`Story folgen`, Ablauf nach 14 Tagen Ruhe).
- **Quellen, Medien & Offline:** 196 vorkonfigurierte Feeds in 6 Sprachen (`de`, `en`, `fr`, `es`, `it`, `pt`), 29 Starterpakete (inkl. aller 16 Bundesländer), 72 HTTPS-Radiosender, OPML-Import/-Export, Volltextsuche, Offline-Kopien, Share Target und Benachrichtigungsbudget (max. N/Tag, Ruhezeiten).
- **Datenschutz by Design:** Alles liegt lokal auf dem Gerät (Schema v7, JSON-Profil-Backup ohne API-Schlüssel). Optionaler WLAN-Geräte-Abgleich per QR-Code ohne Cloud (Standard aus). Web-API-Schlüssel bleiben in `sessionStorage` oder passphrase-verschlüsselt im WebCrypto-Tresor; KI-/Vorlese-Anfragen gehen nur auf Knopfdruck an den gewählten Anbieter, im Web über zustandslose Proxys (`/api/ai/proxy`, `/api/tts/proxy`). Details: [`docs/legal/datenschutz.md`](docs/legal/datenschutz.md) (Version 1.1, Stand 2026-12-27).

## Screenshots

| Heute | Für dich | Artikel-Reader | Android-Widget |
| :---: | :---: | :---: | :---: |
| <img src="apps/website/public/screenshots/heute.webp" width="190" alt="Heute mit Aufmacher" /> | <img src="apps/website/public/screenshots/fuer-dich.webp" width="190" alt="Für dich mit Empfehlungen" /> | <img src="apps/website/public/screenshots/artikel.webp" width="190" alt="Artikelansicht im Reader" /> | <img src="apps/website/public/screenshots/widget.webp" width="190" alt="Android-Homescreen-Widget" /> |

## Schnellstart (Lokal)

Voraussetzungen: **Node.js 22+**, npm 10+ (für Android-Builds zusätzlich **JDK 21** und **Android SDK**).

```bash
git clone https://github.com/mixxermannipro/OpenNews.git
cd OpenNews
npm ci
npm run dev          # Web-App + Express-API unter http://localhost:3000
```

Prüfungen & Builds:

```bash
npm run verify                                # Lint, Lizenzen, Tests, Build, Budget, Pages & Docs
npm run lint:unused                           # Ungenutzte Exporte prüfen
npm run reuse:check                           # REUSE-/Lizenz-Metadaten prüfen
node scripts/perf-audit.mjs --enforce --runs=3
npm run test:e2e                              # Playwright-Browsertests
npm --prefix apps/website run verify          # Produktwebsite bauen & testen
```

## Architektur

```text
OpenNews/
├── src/
│   ├── App.tsx                 # Schlanke Shell, Routing & Modale
│   ├── hooks/                  # Domänen-, Sync- & Speicher-Hooks
│   ├── components/             # Feature-Ordner (home, story, reader, media, discover, saved, sources, settings, onboarding, shell, ui)
│   ├── lib/                    # Domänenlogik (ai, api, audio, feeds, i18n, platform, reader, search, storage, stories, ui)
│   ├── styles/                 # Geordnete CSS-Partials (gebündelt in index.css)
│   └── types/                  # Typdefinitionen (news, feed, personalization, ai)
├── functions/api/[[path]].ts   # Cloudflare Pages Functions (/api/*)
├── server.ts                   # Express-Backend & Produktionsserver
├── native/android/             # Capacitor-Plugins, Widget, Push, Android Auto
├── apps/website/               # Produktwebsite für Cloudflare Pages
├── e2e/                        # Playwright-Browsertests
├── scripts/                    # Pages-Build, Budget-, Pool-, Doku- & Feed-Prüfung
└── docs/                       # Vertiefende Dokumentation & Audit-Abschluss
```

## KI-Fähigkeitsmatrix (v0.7.0)

| Fähigkeit | Android (Nano verfügbar) | Android (ohne Nano) | Desktop Chrome/Edge (Built-in-KI) | Firefox/Safari |
| --- | --- | --- | --- | --- |
| Zusammenfassen | Gerät | extraktiv / Cloud* | Gerät (sprachabhängig) / extraktiv | extraktiv / Cloud* |
| Frag die Story | Gerät | Cloud* | Gerät | Cloud* |
| Begriff erklären | Gerät | Cloud* | Gerät | Cloud* |
| Übersetzen | Cloud* | Cloud* | Gerät | Cloud* |
| Mehr wie das | Gerät (Embeddings) | lokal (TF-IDF) | lokal (TF-IDF) | lokal (TF-IDF) |
| Vorlesen | System | System | System | System |

\* nur mit eigenem Schlüssel oder eigenem Endpunkt und ausdrücklicher Zustimmung.

## Plattform-Status (`0.7.0`)

| Bereich | Status | Hinweis |
| --- | --- | --- |
| **Web-App & PWA** | Aktiv | Produktiv auf [opennews-app.pages.dev/app](https://opennews-app.pages.dev/app/), Service Worker & Offline-Unterstützung |
| **Produktwebsite** | Aktiv | Statischer Prerender unter [opennews-app.pages.dev](https://opennews-app.pages.dev/) |
| **Android-App** | Vorbereitung (`0.7.0`) | `versionCode=19` vorbereitet (R8 + `shrinkResources` aktiviert, lokal nicht signiert); zuletzt signiertes `0.5.0`-AAB (`versionCode=17`) im Google-Play-`alpha`-Track ([OWNER.md](docs/agent/OWNER.md)) |
| **iOS / WidgetKit** | Nicht verfügbar | Ungebaut und ungetestet; Entwurfsdateien in `native/ios/` ([ios-widget.md](docs/platform/ios-widget.md)) |

Android-Build (mit `version.properties`, aktuell Code `17`):

```bash
npm run android:sync
cd android && ./gradlew testDebugUnitTest assembleDebug
npm run android:release -- 17
node scripts/verify-android-artifact.mjs --file build/android-release/OpenNews-17.aab
```

## Tests & Qualitätssicherung

- **Web-Unit-Tests:** 636 Tests in 106 Dateien (`npm test`, inkl. Coverage in CI)
- **Web-Komponenten-Tests:** 103 Tests in 32 Dateien (`npm run test:components`, Vitest + Testing Library)
- **Android-JUnit-Tests:** 32 Tests in `OpenNewsAndroidUnitTests.java` (in CI via `android-test-apk.yml`)
- **Playwright E2E:** 58 Browsertests in 14 Dateien (`npm run test:e2e`, inkl. WCAG 2.2 AA & Audit-Suite)
- **Budgets & Sicherheit:** Initial JS `180,2 KiB` gzip (Limit `210 KiB`), `Reader Open` `872 ms`, Biome 0 Fehler/0 Warnungen, `npm run lint:unused`, `npm audit --omit=dev`, gepinnte GitHub Actions, `docs:check` & `reuse:check`

## Dokumentation

| Dokument | Thema |
| --- | --- |
| [docs/README.md](docs/README.md) | Vollständiger Dokumentationsindex |
| [docs/funktionen.md](docs/funktionen.md) | Funktionsreferenz, Server-API, Env-Variablen & Speicher-Schlüssel |
| [PRODUCT.md](PRODUCT.md) | Kernfunktionen (`v0.5.0`) vs. optionale Zusatzmodule |
| [CHANGELOG.md](CHANGELOG.md) | Versionshistorie |
| [docs/audit/PLAN.md](docs/audit/PLAN.md) | Audit-Abschlussnotiz (Phasen 0–6) |
| [docs/audit/BASELINE.md](docs/audit/BASELINE.md) | Gemessene Werte vorher (`0.4.1`) vs. nachher (`0.5.0`) |
| [docs/audit/OFFEN.md](docs/audit/OFFEN.md) | Offene menschliche/externe Checkliste (Play Store, Recht, Hardware) |
| [docs/legal/datenschutz.md](docs/legal/datenschutz.md) | Datenschutzerklärung (Version 1.1, Web & Android) |
| [docs/operations/api-limits.md](docs/operations/api-limits.md) | API-Rate-Limits, Fehlerklassen & Cloudflare-Bindings |
| [docs/features/radio-catalog.md](docs/features/radio-catalog.md) | Radio-Katalog & Android-Auto-Sync |
| [docs/platform/android-release.md](docs/platform/android-release.md) | Signierung, Android Vitals & Release-Checkliste |
| [SECURITY.md](SECURITY.md) | Sicherheitsmodell (inkl. WebCrypto-Tresor) & Meldeweg |
| [AGENTS.md](AGENTS.md) / [CONTRIBUTING.md](CONTRIBUTING.md) | Entwicklungsregeln & Beitragsrichtlinien |

## Lizenz

Open Source, **AGPL-3.0-or-later** ([LICENSE](LICENSE), [LICENSES/AGPL-3.0-or-later.txt](LICENSES/AGPL-3.0-or-later.txt)). Copyright (c) 2026 Manuel Blasaditsch. Bis Commit `d6cd0de2ab7fe5c97678fc9a04e62d2ee5dcd839` unter [Apache-2.0](LICENSES/Apache-2.0.txt) verfügbar. Marke und Logo sind nicht mitlizenziert ([TRADEMARKS.md](TRADEMARKS.md)). Drittlizenzen: [REUSE.toml](REUSE.toml), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [docs/licensing.md](docs/licensing.md).

---

<div align="center">

**OpenNews** · `0.7.0` · Dezember 2026

</div>

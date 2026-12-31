<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg">
  <img src="docs/readme/hero-light.svg" width="100%" alt="OpenNews: Nachrichten-App für Web und Android, ohne Konto, ohne Werbung, ohne Tracking">
</picture>

# OpenNews

**Fertig werden. Jede Story aus vielen Quellen sehen. Niemanden tracken.**

Open-Source-Nachrichten-App für Web (PWA) und Android — lokal personalisiert, ohne Konto, ohne Werbung und ohne Tracking.

[![Release](https://img.shields.io/github/v/release/mixxer-labs/OpenNews?style=flat-square&label=release&color=30343d&logo=github&logoColor=white)](https://github.com/mixxer-labs/OpenNews/releases) [![Web CI](https://img.shields.io/github/actions/workflow/status/mixxer-labs/OpenNews/web-ci.yml?style=flat-square&label=CI&logo=githubactions&logoColor=white)](https://github.com/mixxer-labs/OpenNews/actions/workflows/web-ci.yml) [![Stars](https://img.shields.io/github/stars/mixxer-labs/OpenNews?style=flat-square&label=stars&color=30343d&logo=github&logoColor=white)](https://github.com/mixxer-labs/OpenNews/stargazers) [![Contributors](https://img.shields.io/github/contributors/mixxer-labs/OpenNews?style=flat-square&label=contributors&color=30343d)](https://github.com/mixxer-labs/OpenNews/graphs/contributors) [![Last commit](https://img.shields.io/github/last-commit/mixxer-labs/OpenNews?style=flat-square&label=last%20commit&color=30343d)](https://github.com/mixxer-labs/OpenNews/commits/main) [![License](https://img.shields.io/github/license/mixxer-labs/OpenNews?style=flat-square&label=Lizenz&color=30343d)](LICENSE) ![Version](https://img.shields.io/badge/version-0.8.0-blue?style=flat-square) ![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

[Web-App](https://opennews-app.pages.dev) · [Website](https://opennews-789.pages.dev) · [Releases](https://github.com/mixxer-labs/OpenNews/releases) · [Screenshots](#screenshots) · [Warum OpenNews](#warum-opennews) · [Selbst starten](#schnellstart-lokal) · [Mitmachen](CONTRIBUTING.md)

</div>

<p align="center"><img src="docs/store/assets/feature-graphic.png" width="62%" alt="OpenNews Feature-Grafik mit App-Screens"></p>

<!-- auto:latest-changes:start -->
### Letzte Änderungen

**0.8.0** · 2026-12-29 · [Vollständiges Changelog](CHANGELOG.md)

- **Hinzugefügt:** Lokale KI-Laufzeit (Android LiteRT-LM)
- **Geändert:** Fokus & Verkleinerung (Spur B)
- **Entfernt:** BYOK-Cloud-KI, Cloud-TTS, benutzerdefinierte Endpunkte, KI-/TTS-Server-Proxys…
<!-- auto:latest-changes:end -->

## Warum OpenNews?

- **Fertig für heute:** Endliche Morgen- und Abendausgabe (3/5/10 Min. bzw. 5/8/15 Storys) mit klarem Ende — kein Endlos-Scroll. Dazu **„Seit du weg warst“** nach > 8 h Pause, **Hör-Ausgabe** mit Kapiteln und ein ruhiger **Ruhemodus**.
- **Eine Story, viele Quellen:** Dubletten-Clustering, Perspektivenvergleich und Story-Detailansicht (`#story-<id>`) zählen Verlage statt Feeds, markieren gleiche Agenturtexte, zeigen die sachlichste vorhandene Schlagzeile, Paywall-Hinweise mit freien Alternativen, belegte Quellen-Fakten und blinde Flecken.
- **Erklärbares Ranking & Kontrolle:** „Warum sehe ich das?“ mit Reglern für Aktualität, Vielfalt und Interessen, sofortigem „Weniger davon“ sowie nachverfolgbaren Stories (`Story folgen`, Ablauf nach 14 Tagen Ruhe).
- **Quellen, Medien & Offline:** 196 vorkonfigurierte Feeds in 6 Sprachen (`de`, `en`, `fr`, `es`, `it`, `pt`), 29 Starterpakete (inkl. aller 16 Bundesländer), 72 HTTPS-Radiosender, OPML-Import/-Export, Volltextsuche, Offline-Kopien, Share Target und Benachrichtigungsbudget (max. N/Tag, Ruhezeiten).
- **Datenschutz by Design:** Alles liegt lokal auf dem Gerät (Schema v8, JSON-Profil-Backup). Optionaler WLAN-Geräte-Abgleich per QR-Code ohne Cloud (Standard aus). Keine Cloud-KI, keine Cloud-TTS, keine API-Schlüssel und keine KI-/TTS-Proxys: Zusammenfassungen, Fragen und Vorlesen laufen ausschließlich lokal auf dem Gerät. Details: [`docs/legal/datenschutz.md`](docs/legal/datenschutz.md).

## Screenshots

| Heute | Für dich | Artikel-Reader | Android-Widget |
| :---: | :---: | :---: | :---: |
| <img src="apps/website/public/screenshots/heute.webp" width="190" alt="Heute mit Aufmacher" /> | <img src="apps/website/public/screenshots/fuer-dich.webp" width="190" alt="Für dich mit Empfehlungen" /> | <img src="apps/website/public/screenshots/artikel.webp" width="190" alt="Artikelansicht im Reader" /> | <img src="apps/website/public/screenshots/widget.webp" width="190" alt="Android-Homescreen-Widget" /> |

## Schnellstart (Lokal)

Voraussetzungen: **Node.js 22+**, npm 10+ (für Android-Builds zusätzlich **JDK 21** und **Android SDK**).

```bash
git clone https://github.com/mixxer-labs/OpenNews.git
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

## KI-Fähigkeitsmatrix (lokal-only)

| Fähigkeit | Android (Nano / lokales Modell) | Android (ohne Modell) | Desktop Chrome/Edge (Built-in-KI) | Firefox/Safari |
| --- | --- | --- | --- | --- |
| Zusammenfassen | Gerät | extraktiv | Gerät (sprachabhängig) / extraktiv | extraktiv |
| Frag die Story | Gerät | lokal (Belegsatz) | Gerät / lokal | lokal (Belegsatz) |
| Begriff erklären | Gerät | lokal | Gerät / lokal | lokal |
| Mehr wie das | lokal (TF-IDF) | lokal (TF-IDF) | lokal (TF-IDF) | lokal (TF-IDF) |
| Vorlesen | System | System | System | System |

## Plattform-Status (`0.8.0`)

| Bereich | Status | Hinweis |
| --- | --- | --- |
| **Web-App & PWA** | Aktiv | Produktiv auf [opennews-app.pages.dev/app](https://opennews-app.pages.dev/app/), Service Worker & Offline-Unterstützung |
| **Produktwebsite** | Aktiv | Statischer Prerender unter [opennews-app.pages.dev](https://opennews-app.pages.dev/) |
| **Android-App** | Release (`0.8.0`) | `versionCode=20` (`arm64-v8a`, LiteRT-LM, `24,3 MB` AAB, 16-KB-konform, auf Honor Magic 9 Pro Max / API 37 verifiziert); Play-Track `alpha` ([OWNER.md](docs/agent/OWNER.md)) |
| **iOS / WidgetKit** | Nicht verfügbar | Ungebaut und ungetestet; Entwurfsdateien in `native/ios/` ([ios-widget.md](docs/platform/ios-widget.md)) |

Android-Build (mit `version.properties`, aktuell Code `17`):

```bash
npm run android:sync
cd android && ./gradlew testDebugUnitTest assembleDebug
npm run android:release -- 17
node scripts/verify-android-artifact.mjs --file build/android-release/OpenNews-17.aab
```

## Tests & Qualitätssicherung

- **Web-Unit-Tests:** 603 Tests in 105 Dateien (`npm test`, inkl. Coverage in CI)
- **Web-Komponenten-Tests:** 103 Tests in 31 Dateien (`npm run test:components`, Vitest + Testing Library)
- **Android-JUnit-Tests:** 32 Tests in `OpenNewsAndroidUnitTests.java` (in CI via `android-test-apk.yml`)
- **Playwright E2E:** 58 Browsertests in 14 Dateien (`npm run test:e2e`, inkl. WCAG 2.2 AA & Audit-Suite)
- **Budgets & Sicherheit:** Initial JS `177,1 KiB` gzip (Limit `210 KiB`), AAB `24,3 MB` (16-KB-konform), Biome 0 Fehler/0 Warnungen, `npm run lint:unused`, `npm audit --omit=dev`, gepinnte GitHub Actions, `docs:check` & `reuse:check`

## Dokumentation

| Dokument | Thema |
| --- | --- |
| [docs/README.md](docs/README.md) | Vollständiger Dokumentationsindex |
| [docs/funktionen.md](docs/funktionen.md) | Funktionsreferenz, Server-API, Env-Variablen & Speicher-Schlüssel |
| [PRODUCT.md](PRODUCT.md) | Kernfunktionen (`v0.5.0`) vs. optionale Zusatzmodule |
| [CHANGELOG.md](CHANGELOG.md) | Versionshistorie |
| [docs/agent/BASELINE.md](docs/agent/BASELINE.md) | Gemessene Basiswerte (`0.7.0` → `0.8.0`) |
| [docs/agent/TESTMATRIX.md](docs/agent/TESTMATRIX.md) | Vollständige Testmatrix (Web, Android, Live) |
| [docs/agent/DECISIONS.md](docs/agent/DECISIONS.md) | Architekturentscheidungen (inkl. D-007 bis D-014) |
| [docs/agent/AI_EVAL.md](docs/agent/AI_EVAL.md) | DE/EN-KI-Evaluation (52 Fälle) & Geräte-Inference |
| [docs/legal/datenschutz.md](docs/legal/datenschutz.md) | Datenschutzerklärung (Version 1.1, Web & Android) |
| [docs/operations/api-limits.md](docs/operations/api-limits.md) | API-Rate-Limits, Fehlerklassen & Cloudflare-Bindings |
| [docs/features/radio-catalog.md](docs/features/radio-catalog.md) | Radio-Katalog & Android-Auto-Sync |
| [docs/platform/android-release.md](docs/platform/android-release.md) | Signierung, Android Vitals & Release-Checkliste |
| [SECURITY.md](SECURITY.md) | Sicherheitsmodell (inkl. WebCrypto-Tresor) & Meldeweg |
| [AGENTS.md](AGENTS.md) / [CONTRIBUTING.md](CONTRIBUTING.md) | Entwicklungsregeln & Beitragsrichtlinien |

## Lizenz

Open Source, **MIT** ([LICENSE](LICENSE), [LICENSES/MIT.txt](LICENSES/MIT.txt)). Copyright (c) 2026 Manuel Blasaditsch. Bis Commit `d6cd0de2ab7fe5c97678fc9a04e62d2ee5dcd839` unter [Apache-2.0](LICENSES/Apache-2.0.txt) verfügbar. Marke und Logo sind nicht mitlizenziert ([TRADEMARKS.md](TRADEMARKS.md)). Drittlizenzen: [REUSE.toml](REUSE.toml), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [docs/licensing.md](docs/licensing.md).

---

<div align="center">

**OpenNews** · `0.8.0` · Dezember 2026

</div>

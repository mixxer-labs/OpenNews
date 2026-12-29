# OpenNews Basislinie (Phase 0 – Stand 29.12.2026)

Ausgangspunkt für den autonomen Verbesserungsauftrag `0.6.0` (versionCode `18`) → `0.7.0` (versionCode `19`).

## Abhängigkeiten vor der Basislinie

- **PR #545** (`vite` 8.4.4 → 8.4.6 in `apps/website`): branch aktualisiert, alle Pflichtchecks grün, per Squash-Merge in `main` (`4c29c2f`).
- **PR #546** (Dependabot-Gruppe, 9 Abhängigkeiten): Web CI schlug wegen veralteter `THIRD_PARTY_NOTICES.md` fehl. Auf `pr-546-fix` auf `main` rebased, `npm run notices:generate` ausgeführt, über **PR #549** mit allen grünen Checks (inkl. `OpenNews Android Test APK`) gemergt (`8a0a0ff`). PR #546 geschlossen.
- Hinweis zu `Dependabot Auto-Merge`: GitHub meldet `Auto merge is not allowed for this repository (enablePullRequestAutoMerge)`. Owner-Hinweis in `docs/agent/OWNER.md`.

## Verifizierte Messwerte (Web & Website)

| Metrik | Basiswert (`0.6.0`) | Budget / Ziel | Status |
| --- | --- | --- | --- |
| `npm run verify` (Lint, License, Notices, Unit, Component, Build, Budget, Pages, Docs) | Exit 0 | Exit 0 | OK |
| Unit-Tests (`npm test`) | 616 / 616 (51 Suites, 106 Dateien) | alle grün | OK |
| Komponenten-Tests (`npm run test:components`) | 98 / 98 (32 Dateien) | alle grün | OK |
| Playwright E2E (`npm run test:e2e`) | 56 / 56 (14 Specs, ~1,3 min) | alle grün | OK |
| Website (`apps/website run verify`) | 10 / 10 Unit, 15 / 15 E2E | alle grün | OK |
| Initial JS (gzip) | `178.6 KiB` (`570.5 KiB` raw) | ≤ `210 KiB` gzip | OK |
| CSS (gzip) | `21.8 KiB` | — | OK |
| Home FCP / LCP / CLS / TBT / INP | `1712 ms` / `1840 ms` / `0` / `79 ms` / `66 ms` | `perf-audit --enforce` | OK |
| Reader Open / Summary / CLS / TBT / INP | `1372 ms` / `106 ms` / `0` / `0 ms` / `106 ms` | `perf-audit --enforce` | OK |
| Settings Open / Search / CLS / TBT / INP | `1249 ms` / `61 ms` / `0` / `0 ms` / `61 ms` | `perf-audit --enforce` | OK |
| Katalog / Starter-Packs / Radio-Sender | 196 / 29 / 72 | — | OK |
| README-Zeilen | 145 | < 250 | OK |
| Android JUnit-Dateien | 32 | CI (`OpenNews Android Test APK`) | OK (CI) |

### Route Bundle Sizes (gzip)

- Entry / Shell: `178.6 KiB` (`570.5 KiB` raw)
- `ArticleReaderModal`: `24.2 KiB`
- `SettingsView`: `17 KiB`
- `Preferences`: `16.6 KiB`
- `MediaView`: `14.9 KiB`
- `Locale DE`: `12.4 KiB` / `Locale EN`: `11.1 KiB`
- `DiscoverView`: `10 KiB`
- `SavedView`: `8.2 KiB`
- `MiniAudioPlayer`: `6 KiB`
- `AudioBriefing`: `4.1 KiB`

## Bekannte Feed- & Stream-Ausfälle (Issue #544)

- `[feed] https://www.espn.com/espn/rss/news` (ESPN): `202 invalid-body` (2× in Folge, meldepflichtig)
- `[feed] https://dubisthalle.de/feed`: `403` (1/2)
- `[feed] https://www.politico.eu/feed/`: `403` (1/2)
- `[feed] https://www.nature.com/nature.rss`: `503` (1/2)
- `[radio] kexp` (KEXP 90.3 FM, US): `HTTP 502` (`https://kexp-mp3-128.streamguys1.com/kexp128.mp3`)

## Lokale Umgebungslücken (Android)

- Lokal verfügbar: Node `v26.13.1`, npm `12.2.3`, `gh`, OpenJDK `25.0.5.1`, Playwright Chromium (`~/.cache/ms-playwright`).
- Lokal **nicht** verfügbar: JDK 21, Android SDK (`ANDROID_HOME`/`ANDROID_SDK_ROOT` leer), `adb`, Android-Emulator.
- Konsequenz: Lokale Android-Builds sowie Emulator-Messungen (Kaltstart, Scroll-Jank, 16-KB-Laufzeit, Flugmodus auf Gerät, AAB-Größe) können nicht lokal ausgeführt werden und sind in `docs/agent/OWNER.md` eingetragen. Android-Kompilierung und JUnit-Tests werden über GitHub Actions (`OpenNews Android Test APK`) geprüft.
- Hinweis aus `OPENNEWS_AGENT_PLAN.md`: Debug-APK laut Release-Bericht ca. 70 MB; echte Hardware-Tests stehen laut Release-Bericht noch aus.

## Kernwege (Basisprüfung via E2E)

Alle 5 Kernwege laufen automatisiert in Playwright (`core-flow.spec.ts`, `full-walkthrough.spec.ts`, `news.spec.ts`, `offline-and-resilience.spec.ts`, `personalization-onboarding.spec.ts`, `accessibility.spec.ts`) grün:
1. Onboarding & Quellenwahl
2. Tagesausgabe lesen (Fortschritt & Ende)
3. Artikel lesen & Zusammenfassung / Volltext (Opt-in)
4. Story vergleichen (`StoryDetailModal`)
5. Offline öffnen & gespeicherte Artikel lesen

Reibungspunkte für die Spuren (Code-Befunde werden von den jeweiligen Workern in Phase 1/2 verifiziert und gezielt behoben):
- Feed-Ausfallbehandlung und Auto-Pausierung mit klarem Hinweis (Spur A)
- Offline-Vorladen der gesamten Tagesausgabe inkl. Volltext/Bildern & sichtbarem Stand (Spur B)
- Klare Trennung Basis/Erweitert in Einstellungen & max. 3 Aktionen je Karte (Spur E)
- DACH-Clustering-Benchmark & „Neu seit dem letzten Lesen" (Spur C)
- Quellenbeleg je KI-Aussage & Halluzinations-/Prompt-Injection-Schutz (Spur D)
- Bundle-/R8-/Lifecycle-Optimierung & Bereinigung toter Exporte (Spur F)

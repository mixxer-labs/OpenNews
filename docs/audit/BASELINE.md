# OpenNews Baseline (B0)

Stand: 2026-12-27 · Basis: `main` @ `202a952` · Version: `0.4.1`

## Gemessene Prüfungen & Metriken

| Prüfung / Metrik | Wert (Baseline) | Ziel / Limit |
| --- | --- | --- |
| `npm run lint` (`tsc` + `biome`) | grün, **1 Warnung** (`dangerouslySetInnerHTML` in `SyncSettingsSection.tsx`) + 1 Biome-Deprecation-Hinweis (`biome.json`) | 0 Warnungen |
| `npm run license:check` | grün (17 Prüfungen) | grün |
| `npm run notices:check` | grün (119 Produktionspakete) | grün |
| `npm run reuse:check` | grün (dokumentierte Apache-2.0-Ausnahme) | grün |
| `npm audit --omit=dev --audit-level=moderate` | 0 Schwachstellen | 0 |
| `npm test` (Unit-Tests) | **489/489** grün (72 Dateien) | grün |
| `npm run test:components` (Vitest) | **87/87** grün (28 Dateien) | grün |
| `npm run test:e2e` (Playwright) | **35/35** grün (10 Dateien) | grün |
| `npm --prefix apps/website run verify` | grün (10 Unit-Tests, 15 E2E-Tests) | grün |
| `npm run docs:check` | grün (README 155 Zeilen, 39 Markdown-Dateien) | grün |
| **Initial JS** (`check-web-budget.mjs`) | **208,4 KiB gzip** (651,9 KiB raw laut perf-audit; 208,3 KiB gzip) | T1: ≤ 170 KiB · Q2: ≤ 180 KiB (aktuelles Gate: 210 KiB) |
| **CSS** (`perf-audit.mjs`) | **21,0 KiB gzip** | ≤ 25 KiB gzip |
| **Home FCP** (Median, 3 Läufe) | **1780 ms** | — |
| **Home LCP** (Median, 3 Läufe) | **1888 ms** | Q2: < 2000 ms (Gate: 2800 ms) |
| **Home CLS** (Median, 3 Läufe) | **0.0143** | Q2: < 0.05 (Gate: 0.1) |
| **Home TBT** (Median, 3 Läufe) | **45 ms** | Gate: 600 ms |
| **Home INP** (Median, 3 Läufe) | **69 ms** | Gate: 250 ms |
| **Reader Open / Summary** | **859 ms / 301 ms** (TBT 0 ms, INP 301 ms) | Gate: 1500 ms |
| **Settings Open / Search** | **1003 ms / 49 ms** (TBT 0 ms, INP 49 ms) | Gate: 1600 ms |
| Sichtbare Storys bei `390×844` (oberhalb des Falzes) | **1** Story (1 vollständig sichtbar) | U1: ≥ 3 Storys |
| Build-Warnung | `INEFFECTIVE_DYNAMIC_IMPORT` auf `src/lib/feeds/nativeFeed.ts` | T1: keine Warnung |
| Android Gradle-Tests | lokal nicht ausführbar (kein Android SDK, OpenJDK 25 statt JDK 21) | CI (`android-test-apk.yml`) |

## Route-Bundles (gzip / raw)

- Home / Shell (Entry): 208,3 KiB gzip (651,9 KiB raw)
- DiscoverView: 10,0 KiB gzip (35,2 KiB raw)
- MediaView: 13,7 KiB gzip (58,0 KiB raw)
- SavedView: 8,2 KiB gzip (31,0 KiB raw)
- Preferences / Settings: 12,2 KiB gzip (47,8 KiB raw)
- SettingsView: 12,5 KiB gzip (52,2 KiB raw)
- ArticleReaderModal: 20,8 KiB gzip (74,1 KiB raw)
- MiniAudioPlayer: 6,0 KiB gzip (20,5 KiB raw)
- AudioBriefing: 4,1 KiB gzip (13,5 KiB raw)
- Locale DE: 12,3 KiB gzip (34,7 KiB raw)
- Locale EN: 11,0 KiB gzip (31,3 KiB raw)

## Mobile Screenshots (lokal, nicht committed)

Abgelegt unter `test-results/baseline-screenshots/` (gitignored):
- `heute-390x844.png` (63 KB)
- `story-390x844.png` (63 KB)
- `reader-390x844.png` (79 KB)
- `entdecken-390x844.png` (74 KB)

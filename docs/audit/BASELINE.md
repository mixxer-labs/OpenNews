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

## Q2 – Vorher/Nachher (nach Phase 1–4 + Lazy-Loading `DailyBriefingCard`)

| Metrik | Baseline (B0) | Nach Q2 (Median, 3 Läufe) | Ziel / Gate |
| --- | --- | --- | --- |
| **Initial JS** (`check-web-budget.mjs`) | 208,4 KiB gzip | **177,2 KiB gzip** | Q2: ≤ 180 KiB · Gate: 210 KiB |
| **Initial JS** (`perf-audit.mjs`) | 208,3 KiB gzip (651,9 KiB raw) | **177,1 KiB gzip (565,8 KiB raw)** | Q2: ≤ 180 KiB |
| **CSS** (`perf-audit.mjs`) | 21,0 KiB gzip | **21,6 KiB gzip** | ≤ 25 KiB gzip |
| **Home FCP** | 1780 ms | **1640 ms** | — |
| **Home LCP** | 1888 ms | **1740 ms** | Q2: < 2000 ms · Gate: 2800 ms |
| **Home CLS** | 0,0143 | **0** | Q2: < 0,05 · Gate: 0,1 |
| **Home TBT / INP** | 45 ms / 69 ms | **45 ms / 70 ms** | Gate: 600 ms / 250 ms |
| **Reader Open / Summary** | 859 ms / 301 ms | **881 ms / 433 ms** (CLS 0, TBT 0 ms) | Gate: 1500 ms |
| **Settings Open / Search** | 1003 ms / 49 ms | **1001 ms / 50 ms** (CLS 0, TBT 0 ms) | Gate: 1600 ms |
| Sichtbare Storys bei `390×844` | 1 Story | **3+ Storys** (U1) | U1: ≥ 3 Storys |

## Abschlussmessung nach Phase 6 (`0.5.0`)

Gemessen nach Merge von C6 (`main` @ `90cf94a`) mit `NODE_ENV=production npm run build && node scripts/check-web-budget.mjs && node scripts/perf-audit.mjs --enforce --runs=3`:

| Prüfung / Metrik | Baseline (`B0`, `0.4.1`) | Nach Phase 6 (`0.5.0`) | Ziel / Gate |
| --- | --- | --- | --- |
| `npm run lint` (`tsc` + `biome`) | 1 Warnung + 1 Deprecation-Hinweis | **0 Fehler, 0 Warnungen, 0 Deprecations** | 0 Warnungen |
| `npm run lint:unused` | nicht vorhanden | **0 tote Exporte** (69 intern genutzt) | 0 tote Exporte |
| `npm test` (Unit-Tests) | 489/489 (72 Dateien) | **571/571 (94 Dateien)** | grün |
| `npm run test:components` (Vitest) | 87/87 (28 Dateien) | **93/93 (31 Dateien)** | grün |
| `npm run test:e2e` (Playwright) | 35/35 (10 Dateien) | **47/47 (11 Dateien)** | grün |
| Android-JUnit-Tests (`android-test-apk.yml`) | lokal nicht ausführbar | **31 Tests grün in GitHub CI** | grün |
| **Initial JS** (`check-web-budget.mjs`) | 208,4 KiB gzip | **177,1 KiB gzip** (−31,3 KiB) | Q2: ≤ 180 KiB · Gate: 210 KiB |
| **Initial JS** (`perf-audit.mjs`) | 208,3 KiB gzip (651,9 KiB raw) | **177,1 KiB gzip (565,6 KiB raw)** | Q2: ≤ 180 KiB |
| **CSS** (`perf-audit.mjs`) | 21,0 KiB gzip | **21,6 KiB gzip** | ≤ 25 KiB gzip |
| **Home FCP** (Median, 3 Läufe) | 1780 ms | **1668 ms** (−112 ms) | — |
| **Home LCP** (Median, 3 Läufe) | 1888 ms | **1772 ms** (−116 ms) | Q2: < 2000 ms · Gate: 2800 ms |
| **Home CLS** (Median, 3 Läufe) | 0,0143 | **0** | Q2: < 0,05 · Gate: 0,1 |
| **Home TBT / INP** (Median, 3 Läufe) | 45 ms / 69 ms | **56 ms / 80 ms** | Gate: 600 ms / 250 ms |
| **Reader Open / Summary** | 859 ms / 301 ms | **1376 ms / 111 ms** (CLS 0, TBT 0 ms, INP 111 ms) | Gate: 1500 ms |
| **Settings Open / Search** | 1003 ms / 49 ms | **1078 ms / 61 ms** (CLS 0, TBT 0 ms, INP 61 ms) | Gate: 1600 ms |
| Sichtbare Storys bei `390×844` | 1 Story | **3+ Storys** (U1) | U1: ≥ 3 Storys |
| Build-Warnung `INEFFECTIVE_DYNAMIC_IMPORT` | `nativeFeed.ts` | **keine** | T1: keine |

# OpenNews Testmatrix (`0.8.0`)

Legende: `⬜` offen · `✅` bestanden (mit Beleg) · `❌` fehlgeschlagen · `⚠️` eingeschränkt / Begründung

## 1. Screens, Dialoge & Abläufe × Zustände / Viewports (Web / Playwright)

| Bereich | Hell/Dunkel | 390×844 | Tablet (768×1024) | 1440×900 | 200 % Schrift | Offline | Leer / Lädt / Fehler | 6 Sprachen (DE/EN/FR/ES/IT/PT) | axe (0 crit/serious) | Beleg |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Onboarding Wizard | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/full-walkthrough.spec.ts` + `r8-home-portrait.png` |
| Heute (Home / Tagesausgabe) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 58/58 E2E + Tablet-Skript (0 severe, 0 overflow, 6/6 Sprachen) |
| Artikel-Reader + Zusammenfassung + Volltext | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/news.spec.ts`, `accessibility.spec.ts`, `ReaderAndContrast.test.tsx` (Tablet nur Home separat getestet) |
| Story-Detail / Quellenvergleich | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/audit-features.spec.ts` (F1/F4), `accessibility.spec.ts` |
| Entdecken & Suche | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/news.spec.ts`, `full-walkthrough.spec.ts` |
| Gespeichert (Warteschlange / Zitate / Algo) | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/accessibility.spec.ts`, `SavedView` tests |
| Quellen-Manager & Custom Feed | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/news.spec.ts` (Custom Feed + OPML) |
| Audio / Radio / Vorlesen | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/news.spec.ts` (72 Sender, Radio/Briefing, kein Clips-Theater) |
| Einstellungen (allgemein, Design, Offline, Datenschutz) | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/settings-overhaul.spec.ts`, `r8-settings.png` |
| Lokale KI-Modelle (Katalog, Download, Pause/Resume, Löschen, Meldeweg) | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `LiteRtAndReportFlow.test.tsx`, `r8-ai-models.png`, `getSummaryStyleLabel` Fix (6 Sprachen) |
| Backup Export/Import & RFC1918 Sync | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/full-walkthrough.spec.ts`, `deviceSync.test.ts` |
| Command Palette & Shortcuts Modal | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/full-walkthrough.spec.ts` |
| `prefers-reduced-motion` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | `e2e/audit-features.spec.ts` + `accessibility.css` (3 neue `linear()`-Tokens deaktiviert) |
| Kein WebGPU (Firefox / WebKit-Fallback) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Playwright-Test ohne `navigator.gpu` / `WebAssembly.Suspending`: `pageErrors: 0`, sauberer Fallback (`D-012`) |

## 2. Android-Gerätetests (Honor Magic 9 Pro Max `WKL-AN20`, API 37)

| Szenario | Status | Messwert / Beleg |
| --- | --- | --- |
| Neuinstallation (R8 Release-Build, `.dev`-Suffix) | ✅ | `44.250.683 B` (`-31 %` vs. 64 MB Basislinie), `0` R8-Crashes; Play Store `io.opennews.app` `0.4.1` unverändert |
| Upgrade-Migration `0.7.0` → `0.8.0` (Schema v7 → v8) | ✅ | Unit-/E2E-Migrationstests (`storage.test.ts`, `upgrade-060-070.spec.ts` / `storageMigrations.ts` v8); `io.opennews.app` auf Gerät wegen Play-Signatur geschützt (`D-007`) |
| Kaltstart (`am start -W`) & Zeit bis erste Story | ✅ | R8 Kaltstart **`119 ms`** (post-Monkey `251 ms`), Debug **`359–389 ms`**; Web Home LCP `1748 ms` |
| Frame-Timing (`dumpsys gfxinfo`, < 5 % verspätete Frames) | ✅ | **`5/715` Janky frames (`0,70 %`)**, legacy `1 (0,14 %)`, 50th `7 ms`, 90th/95th `10 ms`, 99th `15 ms`, Missed Vsync `0` |
| Hell / Dunkel & 200 % Schriftgröße | ✅ | Dunkelmodus auf Honor Magic 9 Pro Max (`r8-post-monkey.png`, `r8-profile.png`, `r8-settings.png`, `r8-ai-models.png`); Hell/Dunkel + 200 % Schrift in Playwright E2E (0 axe) |
| Rotation & Predictive Back | ✅ | Landscape-Screenshot `r8-home-landscape.png` (responsive 3-Spalten-Layout); `enableOnBackInvokedCallback="true"` + `OnBackPressedCallback` aktiv |
| Flugmodus / Offline-Start | ⚠️ | Auf Wireless-ADB-Gerät nicht per `svc wifi disable` getrennt (würde ADB-Sitzung abbrechen); Offline-Kaltstart & gespeicherter Artikel offline in Playwright E2E bestanden |
| Netzwechsel (WLAN ↔ mobil/offline) | ⚠️ | Auf Wireless-ADB-Gerät nicht hart getrennt; HTTP-503-Retry, WLAN-Pflicht-Check & Range-Resume verifiziert |
| Process Death (`am kill` + Resume) | ✅ | `am kill io.opennews.app.dev` + `am start -W` -> `LaunchState: COLD`, **`119 ms`**, `0` Crashes |
| LiteRT-LM E2B laden & deutsche Antwort auf Gerät | ✅ | `gemma-4-E2B-it.litertlm` SHA-256 verifiziert; GPU→CPU-Fallback aktiv, warm **`loadMs: 0 ms`, `latencyMs: 4129 ms`**, valides DE-JSON ([AI_EVAL.md](AI_EVAL.md)) |
| Abgebrochener Modell-Download & Fortsetzen (`Range`) | ✅ | Pause bei `28.293.287 B` (`6,55 MB/s`), Range-Resume bis `2.481.831.936 B` (`271,9 s`), SHA-256 `3bbd6af6...` exakt |
| Voller Speicher / Speicherprüfung vor Download | ✅ | 512-MB-Sicherheitsreserve in JUnit, `modelCatalog.test.ts` & `LiteRtAndReportFlow.test.tsx` (Button deaktiviert) verifiziert; auf Gerät `377.40 GB` frei angezeigt |
| Monkey-Test (`500` Events, 0 Crashes/ANRs) | ✅ | `Events injected: 500`, `0` Crashes, `0` ANRs, `0` R8-Fehler |
| 16-KB-Seitengröße (`zipalign -c -P 16 4` & `readelf -l`) | ✅ | `zipalign 16-KB OK`; `libdatastore_shared_counter.so`, `liblitertlm_jni.so`, `libtranslate_jni.so` alle **`align=[0x4000]`** |
| Visuelle Prüfung Screenshots (`read_file`) | ✅ | `r8-home-portrait.png`, `r8-home-landscape.png`, `r8-post-monkey.png`, `r8-profile.png`, `r8-settings.png`, `r8-ai-models.png` geprüft; `getSummaryStyleLabel`-Fund behoben |

## 3. Live-Verifikation (Cloudflare Pages)

| Prüfung | Status | Beleg |
| --- | --- | --- |
| `https://opennews-app.pages.dev/version.json` zeigt `0.8.0` + Release-Commit | ✅ | `{"version":"0.8.0","versionCode":20,"commit":"c427c86","builtAt":"2026-12-29T19:58:02.456Z"}` |
| `https://opennews-app.pages.dev/app/version.json` zeigt `0.8.0` + Release-Commit | ✅ | `{"version":"0.8.0","versionCode":20,"commit":"c427c86","builtAt":"2026-12-29T19:58:02.456Z"}` |
| Live-App im Browser (CSP-Header) | ✅ | HTTP 200, `default-src 'self'`, `script-src 'self'`, `referrer-policy: no-referrer`, `x-content-type-options: nosniff`; Playwright Smoke `pageErrors: []` |
| Produktwebsite live erreichbar & aktuell | ✅ | HTTP 200, strikte CSP (`connect-src 'none'`), `has080: true`, `hasByok: false`, `pageErrors: []` |

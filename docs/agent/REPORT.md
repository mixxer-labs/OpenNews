# OpenNews Abschlussbericht (`0.7.0` → `0.8.0` – `versionCode=20`)

Stand: **29. Dezember 2026** · Release-Commit: **`c427c86`** · Tag/Release: **[v0.8.0](https://github.com/mixxermannipro/OpenNews/releases/tag/v0.8.0)** · Play-Track: **`alpha`** (Workflow Run `52601730867`, `success`).

## 1. Vorher / Nachher (gemessen)

| Metrik | `0.7.0` (Basislinie) | `0.8.0` (Ergebnis) | Ziel | Veränderung |
| --- | --- | --- | --- | --- |
| Initial JS (gzip) | `180,1 KiB` | **`177,1 KiB`** | `< 180 KiB` | `-3,0 KiB` |
| CSS (gzip) | `21,8 KiB` | **`20,7 KiB`** | — | `-1,1 KiB` |
| Release-AAB (signiert, GitHub Release) | `33.040.784 B` (33,04 MB) | **`24.365.214 B` (24,37 MB)** | `< 33 MB` | **`-26 %`** (inkl. LiteRT-LM) |
| R8-Release-APK (lokal, unsigned/debug-signed) | `64 MB` | **`44,25 MB`** | kleiner | **`-31 %`** |
| Kaltstart Android (`am start -W`, R8) | nicht gemessen | **`119 ms`** (post-Monkey `251 ms`) | schnell | verifiziert |
| Home FCP / LCP / CLS / INP | `1652 ms` / `1748 ms` / `0` / `76 ms` | **`1644 ms` / `1748 ms` / `0` / `69 ms`** | CLS `0` | `-7 ms` INP |
| Reader Open / Summary / CLS | `860 ms` / `132 ms` / `0` | **`879 ms` / `110 ms` / `0`** | `< 1500 ms` | `-22 ms` Summary |
| Frame-Timing (`dumpsys gfxinfo`, Honor Magic 9 Pro Max) | nicht gemessen | **`5/715` Janky (`0,70 %`)**, 99th `15 ms`, Missed Vsync `0` | `< 5 %` | **7× unter Limit** |
| Codezeilen (`src/` + `native/android/`) | `96.236` | **`95.814`** (nach Spur B: `89.191`, danach LiteRT-LM + Eval + Tests) | reduzieren | `-422` netto |
| README-Zeilen | `144` | **`142`** | `< 250` | ok |
| Dead Exports (`lint:unused`) | `0` | **`0`** (76 internal-only) | `0` | ok |
| Tests (Unit / Comp / JUnit / E2E / Website) | `596` / `100` / `30` / `58` / `25` | **`603` / `103` / `32` / `58` / `25`** | alle grün | alle grün |
| 16-KB-Seitengröße (`zipalign -c -P 16 4` & `readelf -l`) | nicht geprüft | **alle 3 `.so` `align=[0x4000]`**, `zipalign` OK | 16-KB-konform | **100 % konform** |

## 2. Gelieferte Meilensteine (alle PRs 9/9 CI grün, Squash-Merge)

- **Phase 0 (`#559`):** Honor Magic 9 Pro Max (`WKL-AN20`, Android 17 / API 37) per mDNS-Wireless-ADB verbunden, Basislinie & Testmatrix erstellt.
- **Phase 1 / Spur B (`#560`, `31e1236`):** BYOK-Cloud-KI, Cloud-TTS, Custom-Endpoints, `/api/ai/proxy`, `/api/tts/proxy`, WebCrypto-/Android-Keystore-Schlüsseltresor, das vertikale Clips-Theater (`ClipsFeed`, `ClipsSlide`, `useClipsModalLifecycle`) sowie `docs/audit/` entfernt. Schema v8 bereinigt Alt-Keys automatisch bei Erhalt aller Nutzerdaten. Radio (72 Sender) & Android Auto bleiben erhalten (`D-010`).
- **Phase 2 / Spur A (`#561`, `62cf783`):** LiteRT-LM-Laufzeit (`litertlm-android:0.19.1` für JDK 21, `D-013`; `arm64-v8a`, `D-011`) + ML Kit Prompt API (`genai-prompt:1.0.0`) integriert. Modell-Manager für `Gemma 4 E2B IT` (Empfehlung) und `Gemma 4 E4B IT` (Apache-2.0, WLAN-Standard, 512-MB-Speicherprüfung, HTTP-`Range`-Resume, SHA-256, automatischer GPU→CPU-Fallback). Auf Honor Magic 9 Pro Max live verifiziert: Pause bei `28,3 MB` → Resume → `2,48 GB` SHA-256 exakt, warm **`4,1 s`** CPU-Inference mit validem DE-JSON. Web-Spike (`@litert-lm/core@0.21.0`, `D-012`) bestanden (`61 ms` Compile unter `'wasm-unsafe-eval'`), Web-OPFS-Download in `0.8.0` mangels echtem WebGPU-Adapter im Test noch deaktiviert. `EmbeddingGemma 2 Text 270M` gesperrt (`D-014`). **52/52 DE/EN-Eval-Fälle** ([AI_EVAL.md](AI_EVAL.md)). Nutzerinitiierter KI-Meldeweg ohne Telemetrie in `ReaderSummaryDialog.tsx`.
- **Phase 3 / Spur C (`#562`, `97d2d00`):** 3 CSS-`linear()`-Feder-Tokens (`fast`, `standard`, `bouncy`), compositor-freundliches `scaleX`-Progress-Bar-Feedback, `OpenNewsHaptics`-Signale, `prefers-reduced-motion`-Abdeckung, **`0,70 %` Janky frames** auf dem Gerät.
- **Phase 4 / Spur D (`#563`, `d54620a`):** R8-Release-APK (`44,25 MB`, Monkey `500/500`, `0` Crashes/ANRs), 6 R8-Screenshots visuell geprüft (`read_file`), Tablet `768×1024` (0 axe severe), 6/6 Sprachen, No-WebGPU-Fallback (`0` pageErrors), `getSummaryStyleLabel` (6 Sprachen) und deterministische axe-Prüfung (`opennews-fade-in` getrennt von Federkurve).
- **Phase 5 (`#564`, `c427c86`):** Versionssprung `0.8.0` / `versionCode=20`, Release Notes (`de-DE: 376`, `en-US: 361` Zeichen), Data Safety & Website ohne BYOK-Reste. Signiertes AAB auf **Google Play `alpha`** veröffentlicht (`play-store-release.yml` Run `52601730867`, `3m22s`), GitHub Release `v0.8.0` angelegt, Cloudflare Pages live verifiziert:
  - `https://opennews-app.pages.dev/version.json` → `0.8.0` / `20` / `c427c86`
  - `https://opennews-app.pages.dev/app/version.json` → `0.8.0` / `20` / `c427c86`
  - Live-CSP-Header (`default-src 'self'`, `script-src 'self'`, `referrer-policy: no-referrer`, `x-content-type-options: nosniff`) und Playwright-Live-Smoke (`has080: true`, `hasByok: false`, `pageErrors: []`).

## 3. Nicht direkt getestete Punkte (offen benannt)

- **Flugmodus / harter WLAN-Wechsel auf dem echten Gerät:** Auf dem per Wireless-ADB verbundenen Honor Magic 9 Pro Max bewusst nicht getrennt (hätte die ADB-Sitzung unterbrochen); Offline-Kaltstart, gespeicherter Artikel offline und HTTP-503-Retry sind in Playwright E2E bestanden.
- **Upgrade `0.4.1`/`0.7.0` → `0.8.0` direkt über die Play-Store-App auf dem Telefon:** Bewusst nicht überschrieben (`D-007`, Play-Signatur `c4a836d7` bleibt geschützt). Die Schema-v7→v8-Migration ist per Unit- & E2E-Test abgesichert.
- **Echte WebGPU-End-to-End-Inference im Browser:** Headless Chromium besitzt keinen GPU-Adapter; Web-OPFS-Downloads sind daher in `0.8.0` bewusst deaktiviert (`D-012`).
- **Tablet-Viewport (`768×1024`) abseits von Home:** Separat für Home (Hell/Dunkel, 0 axe severe) geprüft; übrige Unteransichten wurden bei `390×844` und `1440×900` geprüft.

## 4. Verbleibende Schritte für den Eigentümer (≤ 5)

1. **Google Play Console → `alpha`-Track:** Rollout `0.8.0` (`versionCode=20`) auf dem eigenen Smartphone testen (insbesondere In-App-Update von `0.4.1` → `0.8.0` inkl. Daten-Erhalt und Modell-Download).
2. **Play Console Data Safety:** Angaben aus [play-store-listing.md](../store/play-store-listing.md) übernehmen (keine API-Schlüssel / kein Cloud-KI-Transfer mehr).
3. **Play Store Release Notes:** Vor Beförderung auf `beta`/`production` die vorbereiteten DE/EN-Notizen (`376` / `361` Zeichen) prüfen und Store-Eintrag über `play-store-listing.yml` (`sync`) abgleichen.
4. **Test-APK aufräumen (optional):** `io.opennews.app.dev` bei Bedarf manuell auf dem Honor Magic 9 Pro Max deinstallieren, um die `2,3 GB` Test-Modelldatei freizugeben.
5. **Rechts-/Pool-Entscheidung (unverändert):** `VITE_STORY_POOL` bleibt bis zur eigenen Prüfung standardmäßig aus.

# OpenNews Basislinie (`0.7.0` → `0.8.0` – Stand 29.12.2026)

Ausgangspunkt für den Abschlussauftrag aus `OPENNEWS_FINAL_PLAN.md` (`v0.7.0`, `versionCode=19`, Commit `20e5f6a`).

## Testumgebung (verifiziert)

- **Node.js / npm:** `v26.13.1` / `12.2.3`
- **JDK 21:** `~/.local/share/jdks/temurin-21` (`21.0.13.1+2-LTS`)
- **Android SDK:** `~/Android/sdk` (`platform-tools/adb`, `emulator`, `build-tools`, `ndk`, `platforms`)
- **Echtes Testgerät:** Honor Magic 9 Pro Max (`WKL-AN20`, Android 17 / API 37, `arm64-v8a`, Qualcomm, 15 GB RAM, 381 GB frei auf `/data`, Page Size `4096`, Serial `ANBX026A09000481`, Wireless Debugging via mDNS).
  - Hinweis: Auf dem Gerät ist OpenNews `0.4.1` (`versionCode=16`) aus dem Play Store (`com.android.vending`) installiert (Signatur `c4a836d7`). Diese Installation wird **nicht** überschrieben oder gelöscht.
- **AVD-Fallback:** `cleancheck`, `planee-dev-api36`, `satzfink-api36`, `tapwing-local-36` vorhanden.
- **Lokaler Release-Keystore:** `OPENNEWS_UPLOAD_KEYSTORE` ist lokal nicht gesetzt; Release-AAB wird über `play-store-release.yml` (Track `alpha`) signiert.

## Gemessene Basiswerte (`0.7.0`)

| Metrik | Basiswert (`0.7.0`) | Ziel (`0.8.0`) | Status |
| --- | --- | --- | --- |
| `npm run verify` | Exit 0 (11 s) | Exit 0 | OK |
| `npm --prefix apps/website run verify` | 10/10 Unit, 15/15 E2E (8 s) | Exit 0 | OK |
| `npm run lint:unused` | 0 dead exports (82 internal-only) | 0 dead exports | OK |
| `npm run radio:sync-android -- --check` | 72 Sender synchron | synchron | OK |
| Initial JS (gzip / raw) | `180.1 KiB` / `573.9 KiB` | **`< 180 KiB` gzip** | knapp über Ziel |
| CSS (gzip) | `21.8 KiB` | — | OK |
| Home FCP / LCP / CLS / TBT / INP | `1652 ms` / `1748 ms` / `0` / `49 ms` / `76 ms` | CLS 0, kein Long-Task | OK |
| Reader Open / Summary / CLS / TBT / INP | `860 ms` / `132 ms` / `0` / `0 ms` / `132 ms` | `< 1500 ms` | OK |
| Settings Open / Search / CLS / TBT / INP | `993 ms` / `49 ms` / `0` / `0 ms` / `49 ms` | `< 1600 ms` | OK |
| Codezeilen (`src/` + `native/android/`) | `96.236` Zeilen | reduzieren | Ausgangswert |
| README-Zeilen | `144` Zeilen | `< 250` Zeilen | OK |
| Android Debug-APK | `70 MB` (`app-debug.apk`) | kleiner | Ausgangswert |
| Android Release-APK (unsigned, R8) | `64 MB` (`app-release-unsigned.apk`) | kleiner | Ausgangswert |
| Android Release-AAB (`v0.7.0` GitHub Release) | `33.040.784 B` (33,04 MB) | **`< 33 MB`** | knapp über Ziel |
| Android Build + JUnit (`./gradlew testDebugUnitTest assembleDebug assembleRelease`) | Exit 0 (28 s) | Exit 0 | OK |
| Playwright E2E (`npm run test:e2e`) | 55/58 passed | 100 % passed | 2 parallel-build Race (`ENOENT dist/index.html` durch gleichzeitiges `android:sync`), 1 echter `color-contrast`-Fund (`desktop 1440x900` auf `bg-[var(--panel-2)]` + `text-[var(--muted)]`) |

## LiteRT-LM & ML-Kit Vorab-Prüfung (exakte Registry-Stände, 29.12.2026)

| Paket / Modell | Version / Commit | Größe | Lizenz |
| --- | --- | --- | --- |
| `@litert-lm/core` (npm) | `0.21.0` | npm | Apache-2.0 |
| `com.google.ai.edge.litertlm:litertlm-android` (Google Maven) | `0.21.0` | AAR `9.78 MB` (+ `litert-ynnpack`, `litert-gpu` 2.5.0) | Apache-2.0 |
| `com.google.mlkit:genai-prompt` (Google Maven) | `1.0.0` (GA) | Maven | Google ML Kit |
| `litert-community/gemma-4-E2B-it-litert-lm` | `c6a1202a829ddd234650c1adaebfa7215c935c8b` | Android `2.48 GB` / GPU `2.39 GB` / Web `2.01 GB` | Apache-2.0 (`gated: false`) |
| `litert-community/gemma-4-E4B-it-litert-lm` | `b36a48015f01c40eb6f973fc4dd3b7e67d1f734e` | Android `3.49 GB` / GPU `3.36 GB` / Web `2.97 GB` | Apache-2.0 (`gated: false`) |
| `litert-community/embeddinggemma-2-text-270m-litert-lm` | `9be6e8b90982095dc05c2bd162e4b954ee4dbac7` | `164.6 MB` | Apache-2.0 (`gated: false`) |

Hugging-Face-Redirect geprüft: `302` → `https://us.aws.cdn.hf.co/xet-bridge-us/...`, `access-control-allow-origin: *`, `accept-ranges: bytes`.

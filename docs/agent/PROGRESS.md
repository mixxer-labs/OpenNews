# OpenNews Fortschritt (`0.7.0` → `0.8.0` – Abschlussauftrag)

| Phase / Aufgabe | Branch | PR | Status | Messwert / Hinweis |
| --- | --- | --- | --- | --- |
| Phase 0: Gerät, Basislinie, Testmatrix, Registry-Check | `chore/v08-phase0-baseline` | #559 | Merged | Honor Magic 9 Pro Max (`WKL-AN20`, API 37, 15 GB RAM) verbunden; `verify` 0, Android build 0 (28 s), `180.1 KiB` JS gzip, AAB `33.04 MB`, `96.236` LOC |
| Phase 1 (Spur B): BYOK/Cloud-KI/Cloud-TTS entfernen, Clips-Theater entfernen, Aufräumen | `feat/v08-track-b-focus-cleanup` | #560 | Merged | Initial JS **`177.1 KiB` gzip** (< 180 KiB), AAB **`32.96 MB`** (`32.964.891 B`, < 33 MB), **`89.191` LOC** (-7.045), 596/596 Unit, 100/100 Comp, 58/58 E2E (0 axe), 0 dead exports, 72/72 Radio sync |
| Phase 2 (Spur A): LiteRT-LM Spike (Android & Web), LocalAI Prompt-API, Modellverwaltung, Eval-Set (≥50), KI-Meldeweg | `feat/v08-track-a-litert-lm` | #561 | Merged | `litertlm-android:0.19.1` (JDK 21, `D-013`) + `arm64-v8a` (`D-011`) -> AAB **`24.32 MB`** (16-KB ok); Web-Spike (`D-012`) ok, Download in 0.8.0 noch aus; Gemma 4 E2B auf Honor Magic 9 Pro Max (`Range`-Resume + SHA-256 + GPU→CPU-Fallback, warm **`4.1 s`**); **52/52 DE/EN Eval**, Initial JS **`177.1 KiB` gzip**, 603 Unit / 103 Comp / 32 JUnit / 58 E2E |
| Phase 3 (Spur C): Motion-System (3 `linear()`-Feder-Tokens), Predictive Back, Haptik, < 5 % Jank | `feat/v08-track-c-motion-polish` | offen | Verifiziert | 3 CSS `linear()`-Tokens (`fast`/`standard`/`bouncy`), `scaleX` Download-Progress, `prefers-reduced-motion` ok, Haptik (`OpenNewsHaptics`), Honor Magic 9 Pro Max **`0.70 %` Janky frames** (`5/715`, 99th `15 ms`, Missed Vsync `0`), CLS `0`, Initial JS **`177.1 KiB` gzip**, 58/58 E2E |
| Phase 4 (Spur D): Vollständige Testmatrix (Web + Honor Magic 9 Pro Max + R8 + 16 KB + Upgrade + Monkey) | offen | — | Offen | — |
| Phase 5: Release `0.8.0` (`versionCode=20`), Play Store `alpha`, GitHub Release, Live-Pages-Check, `REPORT.md` | offen | — | Offen | — |

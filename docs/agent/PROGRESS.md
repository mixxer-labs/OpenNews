# OpenNews Fortschritt (Autonomer Lauf `0.6.0` → `0.7.0`)

| Aufgabe | Spur | Branch | PR | Status | Messwert / Hinweis |
| --- | --- | --- | --- | --- | --- |
| Dependabot Vite Bump (website) | Coordinator | `dependabot/...` | #545 | Merged | `4c29c2f`, CI grün |
| Dependabot Dependency-Gruppe + Notices | Coordinator | `pr-546-fix` | #549 | Merged | `8a0a0ff`, ersetzt #546, Android Test APK grün |
| Basislinie & Ownership | Coordinator | `chore/agent-phase0-baseline` | #550 | Merged | `8711f77`, 616 Unit, 98 Comp, 56 E2E, 178.6 KiB JS gzip |
| Oberfläche (WCAG 2.2 AA, Empty States, ARIA) | E (`ui`) | `feat/track-e-ui-a11y` | #551 | Merged | `d90d114`, 103/103 Comp, 178.9 KiB gzip |
| Feeds & Verlässlichkeit | A (`feeds`) | `feat/track-a-feeds` | #552 | Merged | `ac57391`, 624/624 Unit, Android APK grün, 179.0 KiB gzip |
| Offline zuerst | B (`offline`) | `feat/track-b-offline` | #553 | Merged | `51c6938`, 622/622 Unit, Android APK grün, 180.2 KiB gzip |
| Performance, Größe, Android-Qualität | F (`perf-android`) | `feat/track-f-perf-android` | #555 | Merged | `b65d462`, `Reader Open` -36% (`872 ms`), R8 + `shrinkResources`, 0 dead exports |
| Story-Qualität | C (`stories`) | `feat/track-c-stories` | #554 | Merged | `2ff0f4e`, Benchmark 268 Fälle: P=`1.0000` / R=`1.0000` |
| Lokale KI, Vorlesen, Übersetzen | D (`local-ai`) | `feat/track-d-local-ai` | #556 | Merged | `ab7e1ef`, 636/636 Unit, Android APK & E2E grün, KEXP AAC `200` |
| Upgrade-Test `0.6.0` → `0.7.0` & Release `0.7.0` (`versionCode=19`) | Coordinator | `chore/release-0.7.0` | #557 | Merged | `90bc221`, 58/58 E2E, `Reader Open` `879 ms`, Website grün |
| Google Play Release (`alpha`) | Coordinator | `main` (Workflow) | Run `52540924321` | Success | `v0.7.0`, `app-release.aab` `33.040.784 B` (-6,2 % vs. `v0.5.0`) |
| Abschlussbericht `REPORT.md` | Coordinator | `docs/agent-final-report` | offen | In Arbeit | Finaler Bericht & Owner-Checkliste |

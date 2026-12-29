# OpenNews Abschlussbericht – `0.6.0` → `0.7.0` (Stand 29.12.2026)

Autonomer Verbesserungsauftrag aus `OPENNEWS_AGENT_PLAN.md` abgeschlossen. Alle sechs Spuren (A–F), der `0.6.0`→`0.7.0`-Upgrade-Test, das Release **`0.7.0` (`versionCode=19`)** sowie der Upload in den Google-Play-Track **`alpha`** liefen erfolgreich durch.

## Vorher / Nachher (gemessene Werte)

| Metrik | Basislinie (`0.6.0`) | Ergebnis (`0.7.0`) | Differenz / Status |
| --- | --- | --- | --- |
| Web-Unit-Tests (`npm test`) | 616 / 616 (51 Suites) | **636 / 636** (51 Suites) | +20 Tests |
| Web-Komponenten-Tests (`test:components`) | 98 / 98 (32 Dateien) | **103 / 103** (32 Dateien) | +5 Tests |
| Playwright E2E (`test:e2e`) | 56 / 56 (14 Specs) | **58 / 58** (14 Specs, inkl. `0.6.0`→`0.7.0` Upgrade & `1440×900` axe) | +2 Tests |
| Website (`apps/website run verify`) | 10 / 10 Unit, 15 / 15 E2E | **10 / 10 Unit, 15 / 15 E2E** | grün |
| DACH-Clustering-Benchmark | 204 Fälle, P=`1.0000`, R=`0.9630` | **268 Fälle, P=`1.0000`, R=`1.0000`** (`tp=200, fp=0, fn=0`) | +64 Fälle, R +0.037 |
| Initial JS (gzip) | `178.6 KiB` (`570.5 KiB` raw) | **`180.2 KiB`** (`574.9 KiB` raw) | Limit `210 KiB` (-29.8 KiB Puffer) |
| JS-Chunks / PWA-Precache | 95 Chunks / 106 Einträge | **70 Chunks / 81 Einträge** | -25 Chunks / -25 Einträge |
| Reader Open (4× CPU, Slow 4G, Median 3×) | `1369 ms` (CI-Flake `1516–1538 ms`) | **`879 ms`** (`872 ms` auf `ab7e1ef`) | **-490 ms (-35,8 %)**, Limit `1500 ms` |
| Settings Open (Median 3×) | `1072 ms` | **`1034 ms`** | -38 ms, Limit `1600 ms` |
| Home FCP / LCP / CLS / TBT / INP | `1660 / 1760 ms` / `0` / `52` / `77 ms` | **`1672 / 1784 ms` / `0` / `60` / `72 ms`** | CLS `0` |
| Signierte Release-AAB (`app-release.aab`) | `35.215.030 B` (`v0.5.0`, ohne R8) | **`33.040.784 B`** (`v0.7.0`, R8 + `shrinkResources`) | **-2,17 MB (-6,2 %)** |
| Tote Exporte (`npm run lint:unused`) | — | **0 dead exports** (82 internal-only) | grün |
| Radio-Sync (`radio:sync-android --check`) | 72 Sender | **72 Sender synchron** (KEXP → AAC `200`) | grün |
| Biome-Schema | `2.6.11` (Warnung bei CLI `2.6.12`) | **`2.6.12`** (0 Fehler, 0 Warnungen) | behoben |

Hinweis: `v0.6.0` hatte kein signiertes AAB auf GitHub Releases; der Größenvergleich bezieht sich auf das zuletzt signierte `v0.5.0`-AAB (`versionCode=17`).

## Gemergte Pull Requests

| PR | Spur | Inhalt | Merge-Commit |
| --- | --- | --- | --- |
| [#545](https://github.com/mixxermannipro/OpenNews/pull/545) | Phase 0 | Dependabot: `vite` 8.4.4 → 8.4.6 (`apps/website`) | `4c29c2f` |
| [#549](https://github.com/mixxermannipro/OpenNews/pull/549) | Phase 0 | Dependabot-Gruppe (9 Updates, ersetzt #546) + `THIRD_PARTY_NOTICES.md` | `8a0a0ff` |
| [#550](https://github.com/mixxermannipro/OpenNews/pull/550) | Phase 0 | `docs/agent/{BASELINE,OWNERSHIP,PROGRESS,DECISIONS,OWNER}.md` | `8711f77` |
| [#551](https://github.com/mixxermannipro/OpenNews/pull/551) | E (`ui`) | WCAG 2.2 AA Kontraste, Empty States mit nächster Aktion, ARIA-Semantik | `d90d114` |
| [#552](https://github.com/mixxermannipro/OpenNews/pull/552) | A (`feeds`) | Issue #544 (`dubisthalle` Trailing-Slash, `politico-eu` `recommended: false`), `202 invalid-body`-Retry, Charset/BOM, Truncated-XML-Repair, Datumsklemmung, LRU Conditional GET, Redirect-Loop-/SSRF-Härtung | `ac57391` |
| [#553](https://github.com/mixxermannipro/OpenNews/pull/553) | B (`offline`) | Byte-/Anzahl-LRU-Quota (`20`/`60 MiB`), geschützte Lesezeichen bei Quota-Recovery, `IMAGE_CACHE`-Bereinigung, WLAN-/Akku-Gating, Paywall-Schutz, `lastOfflinePackAt` | `51c6938` |
| [#555](https://github.com/mixxermannipro/OpenNews/pull/555) | F (`perf-android`) | Rolldown-Chunking (`Reader Open` -36 %), R8 + `shrinkResources`, idempotente ProGuard-Regeln, `MainActivity`-Lifecycle-Guards, Desktop-`1440×900`-axe | `b65d462` |
| [#554](https://github.com/mixxermannipro/OpenNews/pull/554) | C (`stories`) | DACH-Benchmark 204 → 268 (P/R=`1.0000`), Wire-Chrome-Stripping, normalisiertes URL-Update-Tracking, Lead-Drift-Fallback | `2ff0f4e` |
| [#556](https://github.com/mixxermannipro/OpenNews/pull/556) | D (`local-ai`) | AI-Opt-in-Priorität, `groundSummaryBullets` gegen Halluzination/Prompt-Injection/Phishing-URLs, `AudioFocus`-Auto-Resume, `LocalTranslation.checkAvailability`, KEXP AAC (`200`), Fix `PluginCall.reject` + E2E-Mock | `ab7e1ef` |
| [#557](https://github.com/mixxermannipro/OpenNews/pull/557) | Release | Version `0.7.0` (`versionCode=19`), `CHANGELOG.md`, `PRODUCT.md`, `README.md`, `biome.json` `2.6.12`, `0.6.0`→`0.7.0`-Upgrade-E2E-Test | `90bc221` |

## Google Play Release (`alpha`)

- **Workflow:** `play-store-release.yml` Run [52540924321](https://github.com/mixxermannipro/OpenNews/actions/runs/52540924321) (`track=alpha`, `version_bump=none`) — **success** in `2m56s`.
- **GitHub Release:** [v0.7.0](https://github.com/mixxermannipro/OpenNews/releases/tag/v0.7.0) (`app-release.aab`, `33.040.784 B`).
- **Release Notes DE (430/500 Zeichen):**
  > OpenNews 0.7.0: Zuverlässigere Feeds (Conditional GET, XML-/Charset-Schutz, Issue #544), Offline-Paket mit LRU-Speicherlimit, WLAN-/Akku-Gating & Paywall-Schutz, DACH-Clustering (P/R 1,00 auf 268 Fällen), KI-Antworten mit strenger Quellenbindung gegen Halluzination/Prompt-Injection, Audio-Focus-Fortsetzung nach Anrufen, gehärtete Offline-Übersetzung, 36 % schnellerer Reader-Start (872 ms), R8-Shrinking & WCAG-2.2-AA-Kontraste.
- **Release Notes EN (421/500 Zeichen):**
  > OpenNews 0.7.0: More reliable feeds (conditional GET, XML/charset resilience, #544 fixes), offline-first edition with LRU byte cap, Wi-Fi/battery gating & paywall guard, DACH story clustering (P/R 1.00 on 268 cases), strict source-grounded AI defense against hallucination/prompt injection, call-resume audio focus, hardened offline translation, 36% faster Reader open (872 ms), R8 shrinking & WCAG 2.2 AA contrast fixes.

## Nicht erreichte Ziele / Ungetestete Punkte

- **Lokaler Android-Build / Emulator / echte Hardware:** Auf der Arbeitsmaschine fehlen JDK 21, Android SDK, `adb` und Emulator (`docs/agent/OWNER.md`). Kompilierung, JUnit-Tests und signiertes R8-AAB wurden vollständig in GitHub Actions geprüft; **Kaltstartzeit, Zeit bis erste Story (< 1 s auf Gerät), Flugmodus-Start, Scroll-Jank, 16-KB-Laufzeit, Process Death, Rotation, Predictive Back, Edge-to-Edge, Foldable, TalkBack, 200-%-Schrift, Lockscreen-Audio und Offline-Übersetzung auf echter Hardware** sind nicht automatisiert getestet.
- **Initial JS:** `180.2 KiB` gzip liegt `1.6 KiB` über dem Ausgangswert `178.6 KiB` (aber `29.8 KiB` unter dem harten Budget `210 KiB`). Ursache sind die neuen Grounding-, Offline-Budget- und Clustering-Funktionen.
- **Externe Feeds aus Issue #544:** `espn` liefert lokal `200` (CI `202 invalid-body` vermutlich Datacenter-WAF), `nature` meldete temporär `503`, `politico-eu` blockt per Cloudflare-`403` (bleibt erhalten, aber `recommended: false`).
- **Optionale Follow-ups (nicht blockierend):** `FeedTextUtils`-/ `BriefingSpeech`-/`LocalTranslation`-JUnit-Tests ergänzen; `lastOfflinePackAt` / `groundSummaryBullets`-Belegsätze in der UI anzeigen; veraltete Dateien in `docs/audit/` aufräumen; `StoryDetailModal` Lead-Drift-Lookup nutzen.

## Nächste Schritte für den Owner (max. 10)

1. `0.7.0` (`versionCode=19`) im Google-Play-`alpha`-Track testen (Installation & Update von `0.5.0`/`0.6.0`, Profil/Abos/Lesezeichen bleiben erhalten).
2. Auf echtem Gerät & API-36-Emulator (16-KB-Seitengröße) prüfen: Kaltstart, 2. Start < 1 s, Flugmodus, Scroll-Jank, Lockscreen-Audio/Anruf-Pause, Offline-Übersetzung, TalkBack, 200-%-Schrift, Rotation, Foldable, Predictive Back.
3. Play-Console-Vorabtestbericht (Pre-Launch Report) auf R8-/ProGuard-Crashes prüfen (insb. ML Kit `translate`, `genai-summarization`, Firebase-Opt-out, Capacitor-Plugins).
4. Optional `bundletool dump config/manifest` und `zipalign -c -P 16 4` gegen das `v0.7.0`-AAB prüfen.
5. In GitHub → Settings → General optional „Allow auto-merge“ aktivieren, damit `Dependabot Auto-Merge` nicht mehr fehlschlägt.
6. `politico-eu` (Cloudflare `403`) und `nature` (`503`) beobachten; bei dauerhaftem Ausfall Ersatz-Feed freigeben (Vorschläge in `DECISIONS.md` / Track-A-Hinweisen).
7. Datenschutzerklärung (`docs/legal/datenschutz.md`) und Play Data-Safety-Formular (ML Kit) vor öffentlicher Freigabe rechtlich gegenprüfen.
8. Nach erfolgreichem `alpha`-Test manuell über Promotion in Play Console in Beta/Produktion überführen.

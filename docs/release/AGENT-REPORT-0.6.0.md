# Agent-Abschlussbericht – OpenNews v0.6.0

- **Datum:** 2026-12-27
- **Branch:** `feat/v0.6-consumer-ai` (Basis: `main` @ `03ef955`)
- **Versionen (nur vorbereitet, nicht veröffentlicht):** `0.6.0`, Android `versionCode=18`

## 1. Zusammenfassung in 10 Zeilen

1. Basislinie (`v0.5.0`) vollständig geprüft und in `docs/audit/AUDIT-2026-12-27.md` festgehalten; alle Befunde B1–B8 im Code bestätigt.
2. Zentrale Null-Konfigurations-Standards (`src/config/defaults.ts`), verfeinertes 3-Schritte-Onboarding (Kurz/Normal/Ausführlich, KI-Datenschutz-Default `auto-private`) und kompakte „Warum sehe ich das?“-Infobox auf jeder Karte umgesetzt.
3. Neuer KI-Fähigkeitsrouter (`src/lib/ai/router.ts`) mit klarer Vorrangregel (`auto-private` / `best-quality` / `off`).
4. Android-Plugin `LocalAI` (`LocalSummary` als Alias) um `status`, `download` (WLAN-Default + Fortschritt), `cancel` und mehrsprachigen Prompt-Pfad erweitert (`ADR-0001`).
5. Desktop-Chrome-Built-in-AI (`Summarizer`, `Translator`, `LanguageDetector`, `LanguageModel`) mit Streaming, Klick-only-Download und Deutsch-Fallback-Kette angebunden.
6. BYOK-Cloud-KI durch Per-Anbieter-Zustimmung, dynamische Modellerkennung, Streaming-Vorbereitung, 60-s-Timeout, Proxy-Privacy-Test und Ollama-/LM-Studio-Vorlagen inkl. Android-LAN-Wächter (`ADR-0002`) abgesichert.
7. Dabei zwei reale Probleme gefunden und behoben: fehlendes `http://localhost:*`/`http://127.0.0.1:*` in CSP `connect-src` sowie WCAG-AA-Kontrastdefizite im Onboarding und `HomeFeedList`.
8. Belegte KI-Funktionen (`aiFeedback`, `whatsNew`, `explainTerm`, `relatedStories`), lokale Chrome-Übersetzung und Transparenz-Center (JSON-Export, Widerruf, Komplett-Reset) ergänzt.
9. Desktop-Split-Pane ab `lg:`, `Ctrl/Cmd+K`-Befehlspalette, Tastaturkürzel (`j/k/o/s///?`), Android Predictive Back und getrennte Benachrichtigungskanäle umgesetzt.
10. Kein Push, kein Tag, kein Deployment, keine finale Änderung an `docs/legal/datenschutz.md`, keine aktivierten Produktiv-Flags (`VITE_STORY_POOL`, `VITE_FCM_TOPIC_PUSH`).

## 2. Arbeitspakete

| Phase | Status | Commit | Gezielte Tests / Nachweis |
| --- | --- | --- | --- |
| Phase 0 – Basislinie & Audit | Erledigt | `0e520da` | `docs/audit/AUDIT-2026-12-27.md`, `npm run docs:check` |
| Phase 1 – Erster Start, Onboarding, Erklärbarkeit | Erledigt | `a27df70` | `src/config/defaults.test.ts` (4/4), `e2e/personalization-onboarding.spec.ts` (5/5 inkl. axe & <3 s Start) |
| Phase 2 – KI-Router, LocalAI, Chrome AI, BYOK, Ollama | Erledigt | `3350b88` | `router.test.ts` (8), `localAI.test.ts` (3), `chromeBuiltinAI.test.ts` (5), `aiConsent.test.ts` (3), `modelDiscovery.test.ts` (3), `customEndpoint.test.ts` (4), `aiProxyPrivacy.test.ts` (1), `e2e/chrome-builtin-ai.spec.ts` (2/2), `OpenNewsAndroidUnitTests.java` (+1 `@Test`) |
| Phase 3 – Belegte KI-Funktionen | Erledigt | `f08595e` | `aiFeedback.test.ts`, `whatsNew.test.ts`, `explainTerm.test.ts`, `relatedStories.test.ts` |
| Phase 4 – Transparenz-Center & Rechtsentwurf | Erledigt | `4acb371` | `e2e/transparency-center.spec.ts` (JSON-Export, Löschen, Komplett-Reset), `docs/legal/ENTWURF-KI-KENNZEICHNUNG.md` |
| Phase 5 & 6 – Desktop-/Android-Feinschliff, QA, Sicherheit | Erledigt | `3f0a095` | `UseGlobalShortcuts.test.tsx`, `e2e/desktop-mobile-polish.spec.ts` (Desktop 1440px `Ctrl+K`/`j`/`o`/axe + Pixel 7 `412×915`/0 Overflow/axe), `lint:unused` (0 dead), `reuse:check`, `npm audit --omit=dev` (0 vulns), `perf-audit --enforce --runs=3` |
| Phase 7 – Release-Vorbereitung `0.6.0` | Erledigt | Release-Commit | `version.properties`, `package.json`, `apps/website/package.json`, `CHANGELOG.md`, `PRODUCT.md`, `README.md`, `docs/release/0.6.0.md`, `docs/audit/OFFEN.md` |

## 3. Vorher / Nachher (Messwerte)

| Metrik | Basis (`v0.5.0`) | Nachher (`v0.6.0`) | Limit / Ziel |
| --- | --- | --- | --- |
| Initiales JS (`check-web-budget.mjs`) | `177,2 KiB gzip` | `178,6 KiB gzip` (+1,4 KiB) | ≤ `194,9 KiB` (Gate `210 KiB`) |
| CSS (`perf-audit.mjs`) | `21,6 KiB gzip` | `21,8 KiB gzip` | ≤ `25 KiB gzip` |
| Home FCP / LCP / CLS | `1656 ms` / `1748 ms` / `0` | `1660 ms` / `1752 ms` / `0` | LCP `< 2800 ms`, CLS `< 0,1` |
| Home TBT / INP | `56 ms` / `74 ms` | `55 ms` / `71 ms` | TBT `< 600 ms`, INP `< 250 ms` |
| Reader Open / Summary | `1380 ms` / `109 ms` | `1365 ms` / `103 ms` | `< 1500 ms` |
| Settings Open / Search | `1011 ms` / `47 ms` | `1095 ms` / `48 ms` | `< 1600 ms` |
| Web-Unit-Test-Dateien | `94` (`573` Tests) | `105` (`610` Tests) | steigend, grün |
| Web-Komponenten-Test-Dateien | `31` (`94` Tests) | `31` (`94` Tests) | grün |
| Android-JUnit-`@Test`-Methoden | `31` | `32` | CI-Prüfung offen |
| Playwright E2E | `11` Dateien (`47` Tests) | `14` Dateien (`54` Tests) | grün |
| Dead Exports (`lint:unused`) | `0` | `0` | `0` |
| `npm audit --omit=dev` | `0` | `0` | `0` |

## 4. Architekturentscheidungen (ADRs)

- `docs/decisions/ADR-0001-android-minsdk-genai.md`: `minSdk` wird nicht auf 26 angehoben; ML Kit GenAI wird zur Laufzeit per `SDK_INT >= 26` und reflection-sicherem Status-Check geschaltet, experimentelle APIs bleiben ausgeschlossen.
- `docs/decisions/ADR-0002-android-lan-ai-endpoint.md`: Eigene KI-Endpunkte auf Android erlauben standardmäßig nur HTTPS; privates RFC1918-HTTP erfordert ein explizites Opt-in mit Warnhinweis, und `localhost` auf Android zeigt eine klare Erklärung.

## 5. Prüfstatus (strikt getrennt)

### Automatisiert getestet
- `tsc --noEmit`, `biome check` (0 Fehler/0 Warnungen), `license:check`, `notices:check`, `reuse:check`, `lint:unused` (0 dead exports), `npm audit --omit=dev` (0 Schwachstellen)
- Web-Unit-Tests (`npm test`), Web-Komponenten-Tests (`npm run test:components`)
- Web- & Cloudflare-Pages-Builds (`npm run build`, `check-web-budget.mjs`, `npm run build:pages`)
- `node scripts/perf-audit.mjs --enforce --runs=3`
- Playwright E2E inkl. neuer Specs für Onboarding/Erststart, Ollama-Discovery/Consent/CSP, Transparenz-Center, Desktop `1440×900` (`Ctrl+K`, `j`/`o`, axe) und Pixel 7 `412×915` (Overflow, axe)
- `npm run docs:check` und `apps/website` Verify (siehe finales Kommando)

### Nur gebaut / statisch geprüft (nicht lokal ausgeführt)
- `native/android/LocalAI.java`, `LocalSummary.java`, `MainActivity.java`, `NewsMessagingService.java`, `sync-manifest.mjs`, `OpenNewsAndroidUnitTests.java`: In dieser Umgebung fehlen Android SDK (`ANDROID_HOME`/`ANDROID_SDK_ROOT`), JDK 21 (nur OpenJDK 25), `adb` und Emulator. Kein `assembleDebug` und kein `./gradlew testDebugUnitTest` lokal ausgeführt; Prüfung erfolgt über GitHub Actions (`android-test-apk.yml`).

### Offen (Hardware, Recht, Play Console)
- Echttest von `LocalAI` / Gemini Nano auf Pixel 9/10 (inkl. Deutsch über Prompt API) und einem Nicht-Nano-Android-Gerät.
- Echttest von Desktop-Chrome mit aktivierten Built-in-KI-APIs (`Summarizer`, `Translator`, `LanguageDetector`, `LanguageModel`) sowie Firefox/Safari.
- Rechtliche Prüfung von `docs/legal/ENTWURF-KI-KENNZEICHNUNG.md` (`Art. 50 AI Act`), Story-Pool (`§§ 87f ff. UrhG`) und finalen Data-Safety-Angaben für optionale Cloud-KI in der Play Console.
- Play-Store-Closed-Test, News-Deklaration und Release-Signierung (bewusst nicht ausgeführt).

## 6. Bekannte Risiken & nächste Schritte

- **`com.google.mlkit:genai-prompt`:** In `LocalAI.java` bewusst reflection-basiert eingebunden, damit bestehende Gradle-Builds nicht an fehlenden Maven-Koordinaten scheitern. Beim nächsten Android-SDK-Host-Lauf die stabile Koordinate prüfen und gezielt auf Pixel 9/10 testen.
- **SSE-Streaming für Anthropic/Google:** OpenAI-kompatible Endpunkte (OpenAI, Mistral, Ollama, LM Studio) streamen bereits via SSE; Google/Anthropic liefern aktuell ihren ersten Chunk als Komplettantwort.
- **Nächster Schritt:** Push des Branches `feat/v0.6-consumer-ai` (nur nach Freigabe), CI-Lauf inkl. `android-test-apk.yml` abwarten, Hardware-/Rechtsprüfpunkte in `docs/audit/OFFEN.md` abarbeiten.

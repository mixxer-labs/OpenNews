# Agent-Abschlussbericht – OpenNews v0.6.0

- **Datum:** 2026-12-27
- **Branch:** `feat/v0.6-consumer-ai` (Basis: `main` @ `03ef955`)
- **Versionen:** `0.6.0`, Android `versionCode=18`

## 1. Zusammenfassung in 10 Zeilen

1. Basislinie (`v0.5.0`) vollständig geprüft (`docs/audit/AUDIT-2026-12-27.md`); alle Befunde B1–B8 bestätigt.
2. Zentrale Null-Konfigurations-Standards (`src/config/defaults.ts`), 3-Schritte-Onboarding (`auto-private`) und kompakte „Warum sehe ich das?“-Infobox je Karte umgesetzt.
3. KI-Fähigkeitsrouter (`src/lib/ai/router.ts`) mit klarer Vorrangregel (`auto-private` / `best-quality` / `off`) integriert.
4. Android-Plugin `LocalAI` (`LocalSummary` als Alias) um `status`, `download` (WLAN-Default + Fortschritt), `cancel` und mehrsprachigen Prompt-Pfad erweitert (`ADR-0001`).
5. Desktop-Chrome-Built-in-AI (`Summarizer`, `Translator`, `LanguageDetector`, `LanguageModel`) mit Streaming, Klick-only-Download und Fallback-Kette angebunden.
6. **Universeller Smartphone-Fallback ohne Gemini Nano & ohne API-Key (`fe7f4e7`):** `src/lib/ai/localFallback.ts` schaltet Zusammenfassung, **Fragen** (inkl. Quellen-Zitat im Cluster), **Hintergrund**, **Perspektiven**, **Begriff erklären** und **Transkripte** auf jedem Smartphone und in Firefox/Safari frei — klar als **„Lokal (ohne KI)“** gekennzeichnet.
7. BYOK-Cloud-KI durch Per-Anbieter-Einwilligung, dynamische Modellerkennung, SSE-Streaming, 60-s-Timeout, Proxy-Privacy-Test und Ollama-/LM-Studio-Vorlagen (`ADR-0002`) abgesichert; CSP-Lücke (`localhost`/`127.0.0.1`) und WCAG-AA-Kontrastdefizite behoben.
8. **KI-Kennzeichnung (`Art. 50 EU AI Act`) & Datenschutz v1.2 (`997212e`):** `docs/legal/datenschutz.md`, `apps/website/src/Page.tsx` (DE+EN) und `docs/legal/ENTWURF-KI-KENNZEICHNUNG.md` synchron finalisiert (`KI-erstellt` + Herkunft vs. `Lokal (ohne KI)`, ML Kit Terms, Proxy `no-store`/no-log, lokales Feedback).
9. Live-Test im integrierten Browser (echte Live-Feeds, DE & EN), Firefox-API-Kompatibilitätsprüfung und Android-Emulator-Test (`cleancheck`, API 36, inkl. `ACTION_SEND`) erfolgreich abgeschlossen.
10. Play-Console-Leitfaden & Release-Notes (DE/EN ≤ 500 Zeichen) in `docs/release/0.6.0.md` hinterlegt; Veröffentlichung über PR-Merge nach `main` und `play-store-release.yml` (`track=alpha`, `version_bump=none`).

## 2. Vorher / Nachher (Messwerte)

| Metrik | Basis (`v0.5.0`) | Nachher (`v0.6.0`) | Limit / Ziel |
| --- | --- | --- | --- |
| Initiales JS (`check-web-budget.mjs`) | `177,2 KiB gzip` | `178,6 KiB gzip` (+1,4 KiB) | ≤ `194,9 KiB` (Gate `210 KiB`) |
| CSS (`perf-audit.mjs`) | `21,6 KiB gzip` | `21,8 KiB gzip` | ≤ `25 KiB gzip` |
| Home FCP / LCP / CLS | `1656 ms` / `1748 ms` / `0` | `1660 ms` / `1768 ms` / `0` | LCP `< 2800 ms`, CLS `< 0,1` |
| Home TBT / INP | `56 ms` / `74 ms` | `52 ms` / `76 ms` | TBT `< 600 ms`, INP `< 250 ms` |
| Reader Open / Summary | `1380 ms` / `109 ms` | `1369 ms` / `103 ms` | `< 1500 ms` |
| Settings Open / Search | `1011 ms` / `47 ms` | `1056 ms` / `48 ms` | `< 1600 ms` |
| Web-Unit-Test-Dateien | `94` (`573` Tests) | `106` (`616` Tests) | grün |
| Web-Komponenten-Test-Dateien | `31` (`94` Tests) | `32` (`98` Tests) | grün |
| Android-JUnit-`@Test`-Methoden | `31` | `32` (**32/32 grün**) | lokal via Gradle + JDK 21 |
| Android Debug-APK (`assembleDebug`) | lokal nicht getestet | **70 MB APK grün** | `cleancheck` Kaltstart `1103 ms` |
| Playwright E2E | `11` Dateien (`47` Tests) | `14` Dateien (`56` Tests) | grün |
| Dead Exports (`lint:unused`) | `0` | `0` | `0` |
| `npm audit --omit=dev` | `0` | `0` | `0` |

## 3. Prüfstatus (strikt getrennt)

### Automatisiert getestet & live geprüft
- `tsc --noEmit`, `biome check` (493 Dateien), `license:check`, `notices:check`, `reuse:check`, `lint:unused` (0 dead exports), `npm audit --omit=dev` (0 Schwachstellen)
- Web-Unit-Tests (**616/616** in 106 Dateien), Web-Komponenten-Tests (**98/98** in 32 Dateien)
- Web- & Cloudflare-Pages-Builds (`check-web-budget.mjs`: **178,6 KiB gzip / 210 KiB**)
- `node scripts/perf-audit.mjs --enforce --runs=3`
- Playwright E2E (**56/56** Tests in 14 Specs inkl. Onboarding, Ollama/Consent/CSP, Chrome Built-in AI, Transparenz-Center, Desktop `1440×900` & Pixel 7 `412×915` mit axe)
- **Live-Test im integrierten Browser (`http://127.0.0.1:3000`, DE & EN, echte Feeds):** Onboarding → Startseite (9 Artikel) → Reader → Zusammenfassung → Fragen (**„Lokal (ohne KI)“** / „Local (no AI)“, wörtliches Zitat + Quellenname) → Weitere KI-Werkzeuge (Hintergrund: 4 Punkte, Begriff erklären: Treffer) → Transparenz-Center (Live-Status, Export, Reset). **0 JS-Laufzeitfehler** (1 blockiertes externes `http://`-BBC-Bild gemäß strenger `img-src https:`-CSP).
- **Firefox-Kompatibilitätsprüfung (Code-Audit):** Alle Browser-APIs (`navigator.share`, `navigator.clipboard`, `<dialog>.showModal()`, `Intl.Segmenter`, `backdrop-filter`, Chrome Built-in AI) sind sauber feature-detektiert bzw. in `try/catch` mit universellem Fallback gekapselt. *Hinweis: Auf dem Host war keine lokale Firefox-Binary installiert.*
- **Android lokal (`ANDROID_HOME=~/Android/sdk`, `JAVA_HOME=~/.local/share/jdks/temurin-21`):** `npm run android:sync`, `./gradlew testDebugUnitTest assembleDebug --no-daemon` (**32/32** JUnit, APK in 5 s gebaut). AVD `cleancheck` (API 36, `-gpu host`): Clean-Install, Kaltstart `1103 ms` (`Status: ok`), `LocalAI` & `ArticleShare` registriert, `ACTION_SEND`-Intent fehlerfrei an die laufende Activity zugestellt, Onboarding-Screenshot geprüft, **0 Abstürze / 0 ANRs**.
- `npm run docs:check` und `apps/website` Verify (`10/10` Unit, `15/15` E2E)

### Offen (Hardware, formale Rechtsberatung, Play Console)
- Echttest von **Gemini Nano (`LocalAI`)** auf einem physischen Pixel 9/10 sowie einem Nicht-Nano-Gerät.
- Echttest von Desktop-Chrome mit aktivierten Built-in-KI-Flags sowie physischer Firefox-/Safari-Laufzeitcheck.
- Formale anwaltliche Prüfung (RDG) für `docs/legal/datenschutz.md` v1.2 und Story-Pool (`§§ 87f ff. UrhG`, **`VITE_STORY_POOL` bleibt in Produktion aus**).
- Play Console: News-Deklaration anklicken, Data-Safety-Einträge abgleichen, Closed Test (12 Tester / 14 Tage).

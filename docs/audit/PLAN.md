# OpenNews – Audit & Umsetzungsplan für Coding-Agenten

Stand: 27.12.2026 · Basis: `main` @ `202a952`, Version `0.4.1`

**Ziel:** Die Nachrichten-App, die **fertig wird, jede Story aus vielen Quellen zeigt, alles erklärt und niemanden trackt.** Zielmarkt zuerst DACH.

---

## 0. Arbeitsauftrag (gilt für jeden Agenten)

Arbeite diesen Plan vollständig und autonom ab. Stelle keine Rückfragen.

### Ablauf
1. Lies `AGENTS.md`, `docs/README.md`, `DESIGN.md` und diesen Plan.
2. Lege diese Datei als `docs/audit/PLAN.md` ab. Hake erledigte Aufgaben ab.
3. Pro Aufgaben-ID ein Branch (`feat/S1-story-pool`), ein kleiner PR, `git commit -s`.
4. Reihenfolge: Phase 0 → 6. Parallel nur Aufgaben **ohne gemeinsame Dateien**.
5. Je Aufgabe: Test schreiben → fehlschlagen sehen → implementieren → `npm run verify` → `npm run test:e2e`.
6. Squash-Merge nur bei grüner CI. Danach den Branch löschen.

### Entscheidungsregeln statt Rückfragen
| Situation | Verhalten |
|---|---|
| Mehrdeutigkeit | Kleinste, privateste, rückbaubare Lösung wählen und im PR begründen |
| Secret, Account, echtes Gerät oder Rechtsprüfung nötig | Hinter Flag (Default aus) bauen, in `docs/audit/OFFEN.md` eintragen, weitermachen |
| Plan widerspricht dem Code | Code prüfen, Abweichung in `docs/audit/ENTSCHEIDUNGEN.md` notieren |
| Aufgabe nach 3 Versuchen rot | PR als Draft lassen, Ursache in `OFFEN.md`, nächste unabhängige Aufgabe |

### Harte Grenzen
- Keine Tests löschen oder abschwächen, kein Budget anheben, keine `any`/`@ts-ignore` als Abkürzung.
- Kein Force-Push auf `main`. Keine Secrets ins Repo. Keine Veröffentlichung im Play Store.
- Kein Konto, keine Werbung, kein Tracking, keine Analytics-SDKs.
- Kein Paywall-Umgehen, kein Scraping gegen `publisherPolicy.ts`.
- AGPL-3.0, `TRADEMARKS.md` und REUSE-Angaben bleiben gültig.
- Neue Abhängigkeiten nur mit Begründung im PR, exakt gepinnt, Lizenz AGPL-kompatibel.
- Bestehende `data-testid`, lokaler RFC1918-Sync und Nutzerdaten bleiben erhalten (Migrationen mit Test).

---

## 1. Ausgangslage (selbst gemessen)

| Prüfung | Ergebnis |
|---|---|
| `npm run lint` | grün, 1 Warnung (`dangerouslySetInnerHTML` beim Sync-QR) |
| `npm test` | 489/489 grün |
| `npm run test:components` | 87/87 grün |
| `npm audit --omit=dev` | 0 Schwachstellen |
| Build + `check-web-budget` | **208,4 von 210 KiB gzip** |
| `docs:check` | grün |
| E2E, Android-Build, Lighthouse | **nicht geprüft** |

**Stärken (nicht kaputt machen):** lokale Personalisierung, Dubletten-Clustering, Perspektivenvergleich, Offline-Paket, SSRF-Schutz, Android Widget/Auto, 6 Sprachen, hohe Testabdeckung.

**Hauptschwächen:**
1. Praktisch kein Platz mehr im Startbundle. `rssParser`, `fast-xml-parser` und `ipaddr.js` liegen im Haupt-Chunk. Ein isolierter Build von `nativeFeed.ts` ist ca. 54 KiB gzip groß.
2. Clustering und Perspektiven sehen nur **abonnierte** Quellen. Bei wenigen Abos ist das Kernversprechen schwach.
3. Die Android-„lokale KI“ kann nur Englisch (`LocalSummary.java`, `Language.ENGLISH`).
4. Lokalisierte Strings (`'Für dich'`, `'Alle'`) dienen als interne Typwerte.
5. Große Dateien: `HomeView.tsx` (1262 Zeilen), `deviceSync.ts` (1195), `radioCatalog.ts` (1170), `MediaView.tsx` (951).
6. Mobil ist laut Website-Screenshots oberhalb des Falzes nur **eine** Story sichtbar.
7. Eilmeldungen hängen am 30/60-Minuten-Polling (Android) bzw. an Browser-Hintergrundfunktionen (Web).

---

## 2. Markt & Konkurrenz

### Nutzung
- Weltweit nutzen laut [Digital News Report 2026](https://reutersinstitute.politics.ox.ac.uk/digital-news-report/2026/dnr-executive-summary) erstmals mehr Menschen Social/Video (54 %) als TV (52 %) oder News-Websites und -Apps (51 %) für Nachrichten. Vertrauen: 37 %. Nachrichtenvermeidung: 42 %. KI-Chatbots für News: 10 % (Vorjahr 7 %).
- Deutschland, wöchentliche Online-Reichweite ([HBI, DNR 2026](https://leibniz-hbi.de/hbi-publications/reuters-institute-digital-news-report-2026-ergebnisse-fuer-deutschland/)): tagesschau.de 20 %, t-online 17 %, n-tv 14 %, Bild.de 14 %.

### Warum Nutzer die Apps wählen und was stört
Die Kritikpunkte stammen aus Store-Bewertungen, Fachblogs und teils Konkurrenzseiten. Das sind **Indizien, keine repräsentative Erhebung**.

| Produkt | Gut | Stört | Lehre für OpenNews |
|---|---|---|---|
| Google News | Breite, Personalisierung, „Full Coverage“, schnelle Alerts | Clickbait, überraschende Paywalls, Dubletten, Datensammlung | Paywall vorab zeigen, Clickbait nicht belohnen |
| Apple News | vorinstalliert, ruhig, News+ bündelt Magazine | nur Apple, Abo 12,99 $ | Plattformoffenheit, gute Defaults |
| Tagesschau | höchste Online-Reichweite und höchstes Markenvertrauen | [Kritik am Video-/Story-Redesign](https://www.iphone-ticker.de/tagesschau-app-bringt-listenansicht-zurueck-kritik-haelt-an-273902/), Listenansicht kam zurück | **Text und Liste als Default**, kein Autoplay |
| t-online, n-tv, Bild | schnell, gratis, gewohnt | Werbung, Zuspitzung (Einschätzung) | Ruhe und Werbefreiheit sichtbar machen |
| Ground News | Story über viele Quellen, Bias, Blindspot, Eigentümer | Paywall, US-Fokus, [Kritik am Redesign Okt. 2026](https://mindgrow.io/blog/ground-news-review) (Konkurrenzquelle) | Vergleich gratis, kompakte Dichte, keine Zwangs-Redesigns |
| Particle | KI-Zusammenfassungen, Gegenpositionen, Audio | US-lastig, Extras kostenpflichtig | DACH-Tiefe ist die Lücke |
| [Kagi News](https://blog.kagi.com/kagi-news) | 1× täglich, klares Ende, Quellenangaben, kein Tracking | KI-Text, nur ein Update pro Tag | „Fertig für heute“ plus Live bei Bedarf |
| Folo, Inoreader, Feedly | eigene Quellen, Regeln, KI | Komplexität, Limits, Abo | Power-Funktionen optional halten |
| Social/Video | mühelos, Gesichter, kurz | Zufall, geringes Vertrauen, Endlos-Scroll | Kurzformat ja, Endlos-Feed nein |

Zusätzlich: Apple hat KI-Zusammenfassungen von News-Mitteilungen [nach Falschmeldungen pausiert](https://techcrunch.com/2025/01/16/apple-pauses-ai-notification-summaries-for-news-after-generating-false-alerts). **Schlagzeilen und Pushes werden in OpenNews nie von KI umgeschrieben.**

### Die Lücke
Kein geprüftes Produkt kombiniert: DACH-Story-Vergleich + endliche Ausgabe + erklärbares Ranking + ohne Konto/Tracking + Open Source. Das ist eine Einschätzung aus der Recherche, kein Marktbeweis.

### Nicht-Ziele
Kommentare, soziales Netzwerk, Endlos-Feed, eigene Redaktion, Links/Rechts-Labels ohne lizenzierte Daten, KI-Schlagzeilen, iOS (kein Build-/Testweg).

---

## 3. Phase 0 – Baseline

- [x] **B0** `npm ci && npm run verify && npm run test:e2e && node scripts/perf-audit.mjs --enforce --runs=3` ausführen. Werte nach `docs/audit/BASELINE.md`. Vorhandene rote Tests zuerst reparieren.
  - Zusätzlich mobile Screenshots (390×844) von Heute, Story, Reader, Entdecken mit Playwright speichern (nicht committen).

## 4. Phase 1 – Fundament

- [x] **T1 Startbundle entlasten** (blockiert alle Features)
  - Dateien: `useArticleLoader.ts`, `CustomSourcePanel.tsx`, `SourcesManager.tsx`, `mediaTranscript.ts`, `offlinePack.ts`, `offlinePreload.ts`, `deviceBackup.ts`, `publicHttpUrl.ts`
  - `nativeFeed`, `rssParser`, `opml` nur per `import()` laden. Für den Client eine leichte URL-Prüfung ohne `ipaddr.js` abtrennen. **Die serverseitige SSRF-Prüfung bleibt unverändert.**
  - Akzeptanz: Initial-JS ≤ 170 KiB gzip (Zielwert, geschätzt), keine `INEFFECTIVE_DYNAMIC_IMPORT`-Warnung, Offline-Start funktioniert, Android lädt Feeds.
- [x] **T2 Interne IDs statt UI-Texte**
  - `src/types/`, `HomeView.tsx`, `preferences.ts`, Sync/Backup: `'for-you'`, `'all'` usw. Übersetzung nur in der UI.
  - Migration für alte Werte in Storage, Backup, Sync und Widget, je mit Test.
- [x] **T3 `HomeView` zerlegen**
  - Nach `useHomeStories.ts`, `HomeHeader.tsx`, `HomeFeedList.tsx`, `HomeEmptyStates.tsx`.
  - Akzeptanz: keine Verhaltensänderung, jede Datei < 350 Zeilen.
- [x] **T4 Zusammenfassung in allen Sprachen**
  - Neu `src/lib/ai/extractiveSummary.ts`: `summarizeExtractive(text: string, lang: AppLanguage, max: number): string[]`, wählt nur Originalsätze.
  - Android: ML Kit Summarization nur für `en`, sonst extraktiv. Die [API unterstützt nur EN, JA, KO](https://developers.google.com/ml-kit/genai/summarization/android).
  - Web: beim Chrome-`LanguageModel` erwartete Sprachen an `availability()` und `create()` übergeben. Deutsch erst ab Chrome 149.
  - Akzeptanz: deutscher Artikel liefert ohne API-Key und offline 3 Sätze mit Label „Originalsätze“.
- [x] **T5 Secrets im Web härten:** dauerhafte Klartext-Speicherung von API-Keys ersetzen durch WebCrypto mit Passphrase oder nur `sessionStorage`. Bestehende Keys migrieren. In `SECURITY.md` festhalten, dass XSS auch damit nicht vollständig abgedeckt ist.

## 5. Phase 2 – Story Pool (wichtigster Hebel)

Eine **für alle identische** öffentliche Datei mit Story-Clustern aus dem Katalog. Keine Nutzerdaten, Personalisierung bleibt auf dem Gerät. Damit funktionieren Vergleich, Timeline und Blindfleck auch mit null Abos.

- [x] **S1 Builder**
  - Neu: `scripts/build-story-pool.ts`, `src/lib/stories/poolSchema.ts`, Test mit Fixtures.
  - Nutzt `catalog.ts`, `rssParser.ts`, `clusterStories`, `publisherPolicy.ts`. Timeouts, ETag, max. 5 parallel.
  ```ts
  interface StoryPool { version: 1; generatedAt: string; stories: PoolStory[] }
  interface PoolStory {
    id: string;              // stabil über Läufe
    firstSeenAt: string; updatedAt: string;
    category: NewsCategoryId; languages: AppLanguage[]; regions: string[];
    reports: { sourceId: string; title: string; url: string; publishedAt: string; paywalled: boolean }[];
  }
  ```
  - **Nur Titel, Link, Quelle, Zeit.** Keine Teaser, Bilder, Volltexte oder KI-Texte in der Pool-Datei.
  - ID bleibt erhalten, wenn ≥ 50 % der URLs zum vorigen Lauf passen.
  - Akzeptanz: max. 48 h, < 300 KiB gzip, ein defekter Feed bricht den Lauf nicht ab.
- [x] **S2 Veröffentlichung ohne Secrets**
  - `.github/workflows/story-pool.yml`, Cron alle 30 Minuten, schreibt nur `pool.json` in den Branch `pool` (ein Commit, überschrieben). Minimale Rechte, gepinnte Actions.
  - `/api/pool` in `functions/api/[[path]].ts` und `server.ts` als Cache-Proxy. Android lädt direkt.
  - Datenschutzdoku ergänzen (Android → GitHub sieht IP). Hinweis in `OFFEN.md`: GitHub-Cron kann sich verzögern und wird bei längerer Repo-Inaktivität deaktiviert.
- [x] **S3 Client**
  - `src/lib/stories/poolClient.ts`: `loadStoryPool(signal?: AbortSignal): Promise<StoryPool | null>`, ETag, letzter Stand offline, Schema-Validierung, `null` → heutiges Verhalten.
  - Eigene Feeds lokal mit Pool-Stories zusammenführen. Teaser und Bilder nur aus dem lokalen Feedabruf.
  - Flag `VITE_STORY_POOL` (Default an in Dev, in Produktion aus bis zur Rechtsprüfung, siehe `OFFEN.md`).
- [ ] **S4 Qualitätsmessung Clustering**
  - `src/lib/search/__fixtures__/clusters-de.json`: ≥ 200 reale Überschriften, von Hand bzw. durch zweiten Agenten geprüft gelabelt.
  - Akzeptanz als CI-Test: Precision ≥ 0,95, Recall ≥ 0,75. Falsches Zusammenlegen wiegt schwerer als ein verpasstes.

## 6. Phase 3 – Funktionen, die den Unterschied machen

- [ ] **F1 Story-Seite** (`src/components/story/`)
  - Alle Quellen, Timeline, Überschriften nebeneinander, „frei lesbar“ zuerst, Originallinks, Deep-Link `#story-<id>`.
  - Akzeptanz: Zahl der Quellen zählt Verlage, nicht Feeds. Identische Agenturtitel als „gleicher Text“ markieren.
- [ ] **F2 „Fertig für heute“**
  - `src/lib/stories/dailyEdition.ts`: `buildEdition(stories, profile, minutes: 3|5|10, now): Edition`.
  - 5/8/15 Storys, Fortschritt, klares Ende. Danach kein automatisches Nachladen. Morgen- und Abendausgabe.
  - Mindestens eine wichtige Story außerhalb der Interessen.
- [ ] **F3 „Seit du weg warst“:** nach > 8 h nur neue Entwicklungen, lokal aus `lastSeenAt` je Story.
- [ ] **F4 Story folgen:** lokal gespeichert, „3 neue Berichte“, optionaler Push, Ablauf nach 14 Tagen Ruhe. In Backup und Sync aufnehmen.
- [ ] **F5 Ehrliche Schlagzeile**
  - Aus den **vorhandenen** Titeln des Clusters den sachlichsten als Lead wählen (Abzug für Teaser-Phrasen, Fragezeichen, Versalien, Superlative).
  - Nie umschreiben. Quelle immer sichtbar, alle Varianten auf F1.
- [ ] **F6 Quellen-Transparenz**
  - Neu `src/lib/feeds/sourceFacts.ts`: Eigentümer, Typ (öffentlich-rechtlich, privat, parteinah, staatlich), Land, Bezahlmodell, `evidenceUrl`, `checkedAt`.
  - Nur mit Primärbeleg (Impressum, Gesetz, Register). Unbelegt = „nicht geprüft“.
  - „Blinder Fleck“: z. B. nur ein Quellentyp, ein Land oder eine Sprache berichtet. Als Beschreibung formulieren, nicht als Wertung.
- [ ] **F7 Algorithmus zum Anfassen**
  - Auf `feedExplain.ts` aufbauen: bei jeder Story „Warum sehe ich das?“, Regler für Aktualität, Vielfalt, Interessen; „weniger davon“ wirkt sofort und ist rückgängig machbar.
- [ ] **F8 Ruhemodus:** Themen dämpfen statt nur stummschalten, „Belastendes weniger“ per sichtbarer, editierbarer Regelliste, ohne KI-Stimmungsraten. Sehr wichtige Meldungen bleiben als reine Textzeile.
- [ ] **F9 Benachrichtigungsbudget**
  - Max. N pro Tag (Default 3), Ruhezeiten, eine pro Story, Eilmeldung nur bei Publisher-Kennzeichnung **und** ≥ 3 unabhängigen Verlagen.
  - Android und `sw-breaking.js` mit denselben Testfällen.
  - Optionaler Sofort-Push: ein gemeinsames FCM-Topic, Filter auf dem Gerät. Default aus, Firebase-Einrichtung in `OFFEN.md`.
- [ ] **F10 Regional:** Pakete für alle 16 Bundesländer (öffentlich-rechtlich plus mind. eine weitere Quelle), jede URL mit `scripts/check-feeds.mjs` geprüft. Keine erfundenen Feeds.
- [ ] **F11 Fragen zur Story (BYOK/lokal):** `ArticleQuestions` auf Cluster erweitern. Jede Aussage mit Quellenmarke; Aussagen ohne Beleg verwerfen. Sichtbar „KI-generiert“. Nur auf Knopfdruck.
- [ ] **F12 Hör-Ausgabe:** F2 als Playlist mit Kapiteln über vorhandenes TTS, MediaSession und Android Auto.
- [ ] **F13 Teilen an OpenNews:** PWA `share_target` und Android-Intent → Leseliste. URL-Eingaben streng prüfen.

## 7. Phase 4 – Oberfläche

Vorher `DESIGN.md` und `docs/design/` lesen. Bestehende Designsprache weiterentwickeln.

- [ ] **U1** Header auf eine Zeile verdichten. Akzeptanz: bei 390×844 sind ≥ 3 Storys sichtbar.
- [ ] **U2** Dichte „Kompakt / Komfortabel / Magazin“, Default Komfortabel, sofort umschaltbar.
- [ ] **U3** Story-Karte: Titel, Quellenzahl, Alter, Paywall-Zeichen. Maximal eine Zusatzinfo.
- [ ] **U4** Onboarding in ≤ 3 Schritten und überspringbar. Nachrichten sofort aus dem Pool.
- [ ] **U5** Desktop: Liste plus Lesespalte, vollständige Tastaturbedienung.
- [ ] **U6** WCAG 2.2 AA: axe ohne Verstöße, 200 % Schrift, Screenreader-Reihenfolge, reduzierte Bewegung.

## 8. Phase 5 – Qualität & Release-Vorbereitung

- [ ] **Q1** E2E für F1–F4, F9, offline, Pool-Ausfall, Datenmigration von `0.4.1`.
- [ ] **Q2** Budgets: Initial-JS ≤ 180 KiB nach allen Features, LCP < 2,0 s und CLS < 0,05 im bestehenden Perf-Audit.
- [ ] **Q3** 6 Sprachen vollständig, Test auf fehlende Keys und hartcodierte UI-Texte.
- [ ] **Q4** Version `0.5.0`, `CHANGELOG.md`, Website, Screenshots, Store-Texte, Datenschutzerklärung an neue Datenflüsse anpassen.
- [ ] **Q5** `OFFEN.md` als Checkliste für den Menschen:
  - [News-Deklaration](https://support.google.com/googleplay/android-developer/answer/16189314) in der Play Console prüfen.
  - Bei privatem Konto nach 13.11.2023: Closed Test mit 12 Testern über 14 Tage.
  - Rechtsprüfung Pool (Presseleistungsschutzrecht §§ 87f ff. UrhG) und KI-Kennzeichnung (Art. 50 AI Act, seit 02.08.2026).
  - Test auf echtem Android-Gerät und im Auto.

## 9. Phase 6 – Aufräumen (nach den Features)

- [ ] **C1** Alte Remote-Branches (über 30) nur löschen, wenn `gh pr list --state merged` den zugehörigen PR bestätigt. Rest in `OFFEN.md` listen.
- [ ] **C2** `knip.json` mit korrekten Entry Points anlegen (Vite, Functions, Worker, Website, Tests). Danach ungenutzte Exporte, Dateien und Dependencies entfernen. Kandidaten: `autoprefixer`, `dotenv`, ca. 90 Exporte. **Jeden Treffer per `rg` prüfen**; `@capacitor/android` und `@capacitor/ios` werden nativ bzw. von der CLI gebraucht. CI-Schritt ergänzen.
- [ ] **C3** Dateien > 500 Zeilen nach Verantwortung teilen (ohne Daten- und Sprachdateien), vor allem `deviceSync.ts`, `MediaView.tsx`, `rssParser.ts`, `ArticleReaderModal.tsx`, `server.ts`.
- [ ] **C4** Doku-Drift: README nennt 29 Komponententests (tatsächlich 87), `docs/store/next-steps.md` steht auf `0.3.2`. README sagt, Android stehe über „Google Play / AAB“ bereit: Status prüfen und nur Belegtes schreiben. `.gemini/settings.json` verweist auf ein fehlendes `GEMINI.md`. `docs:check` um die Komponententest-Zahl erweitern.
- [ ] **C5** Veraltete Benchmark-Bilder und Notizen in `docs/product/` archivieren oder entfernen, Links prüfen.
- [ ] **C6** Sync-QR ohne `dangerouslySetInnerHTML` rendern, Lint ohne Warnungen.
- [ ] **C7** README: kurz, Nutzen zuerst, ein Screenshot-Block, Schnellstart, Architektur, Lizenz. `PLAN.md` in eine Abschlussnotiz umwandeln.

## 10. Definition of Done

- [ ] `npm run verify`, `test:e2e`, `perf-audit --enforce`, Website-`verify`, Gradle-Tests grün (oder in `OFFEN.md` begründet).
- [ ] Neue Nutzer sehen ohne Konto und Abo-Auswahl in < 5 s Nachrichten (bei aktivem Pool).
- [ ] Ausgabe lässt sich in ≤ 5 Minuten beenden.
- [ ] Story-Vergleich funktioniert mit 0 eigenen Quellen (bei aktivem Pool).
- [ ] Kein neuer personenbezogener Datenfluss ohne Doku.
- [ ] Abschlussbericht: erledigt, offen, gemessene Werte vorher/nachher.

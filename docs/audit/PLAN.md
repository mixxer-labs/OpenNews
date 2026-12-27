# OpenNews – Audit-Abschlussnotiz

Stand: 27.12.2026 · Abschluss auf Version `0.5.0` (`versionCode=17`, Ausgangsbasis: `main` @ `202a952`, Version `0.4.1`)

Der vollständige Umsetzungsplan (Phasen 0 bis 6) ist abgeschlossen. Alle technischen Aufgaben wurden in kleinen, DCO-signierten Pull Requests mit grüner GitHub CI nach `main` gemergt. Offene Punkte, die Secrets, externe Konten, echte Hardware, eine Rechtsprüfung oder optionale Paketinstallationen erfordern, sind gesammelt in [OFFEN.md](OFFEN.md) dokumentiert.

## Begleitdokumente

- [BASELINE.md](BASELINE.md) – Messwerte vorher (`0.4.1`), nach `Q2` und nach Abschluss von Phase 6 (`0.5.0`)
- [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) – dokumentierte Architekturentscheidungen und Abweichungen
- [OFFEN.md](OFFEN.md) – Checkliste für Play Store, Recht, Hardware, Infrastruktur & optionale Pakete

## Umgesetzte Aufgaben (Phasen 0–6)

### Phase 0 – Baseline
- [x] **B0** (#498) – Baseline-Werte, Audit-Dokumentation und mobile Ausgangs-Screenshots erfasst.

### Phase 1 – Fundament
- [x] **T1** (#499) – Startbundle entlastet (`nativeFeed`, `rssParser`, `opml` lazy; Client-URL-Prüfung ohne `ipaddr.js`).
- [x] **T2** (#500) – Interne IDs statt lokalisierter UI-Texte inkl. Schema-v6-Migrationen (Storage, Backup, Sync, Widget).
- [x] **T3** (#501) – `HomeView.tsx` in Module `< 350` Zeilen zerlegt.
- [x] **T4** (#502) – Mehrsprachige extraktive Zusammenfassung („Originalsätze“) und `LanguageModel`-Sprachhinweise.
- [x] **T5** (#503) – API-Schlüssel im Web gehärtet (`sessionStorage` / passphrase-verschlüsselter WebCrypto-Tresor, Schema v7).

### Phase 2 – Story Pool
- [x] **S1** (#504) – Datenschutzfreundlicher Story-Pool-Builder (`poolSchema.ts`, `build-story-pool.ts`, nur Titel/Link/Quelle/Zeit/Paywall).
- [x] **S2** (#505) – `.github/workflows/story-pool.yml` (ohne Secrets, `pool`-Branch) und `/api/pool` Cache-Proxy.
- [x] **S3** (#506) – Lazy `poolClient.ts` mit ETag, Offline-Cache und Flag `VITE_STORY_POOL` (in Produktion aus bis zur Rechtsprüfung).
- [x] **S4** (#507) – Clustering-Benchmark über 204 DACH-Schlagzeilen (`precision = 1,0`, `recall = 0,963`).

### Phase 3 – Differenzierende Funktionen
- [x] **F1** (#508) – Story-Detailansicht (`#story-<id>`), Verlag-Zählung, Kennzeichnung gleicher Agenturtexte.
- [x] **F2** (#509) – Endliche Tagesausgabe „Fertig für heute“ (3/5/10 Min. → 5/8/15 Storys).
- [x] **F3** (#510) – „Seit du weg warst“-Banner nach > 8 h Abwesenheit.
- [x] **F4** (#511) – Story folgen (lokal, Ablauf nach 14 Tagen Ruhe, Backup & Sync).
- [x] **F5** (#512) – Ehrliche Schlagzeile (sachlichster vorhandener Titel, kein Umschreiben).
- [x] **F6** (#513) – Belegte Quellen-Transparenz (`sourceFacts.ts`) und deskriptiver „Blinder Fleck“-Hinweis.
- [x] **F7** (#514) – Erklärbares Ranking mit Reglern (Aktualität, Vielfalt, Interessen) und sofortigem „Weniger davon“.
- [x] **F8** (#515) – Ruhemodus mit editierbarer Regelliste und reinen Textzeilen für wichtige Meldungen.
- [x] **F9** (#516) – Gemeinsames Benachrichtigungsbudget (Web & Android); optionales FCM-Topic hinter Flag (Standard aus).
- [x] **F10** (#517) – Geprüfte Regional-Feeds und Starterpakete für alle 16 Bundesländer (196 Feeds / 29 Pakete).
- [x] **F11** (#518) – Fragen zur Story auf Cluster erweitert, mit strengem Quellenbeleg-Filter und „KI-generiert“-Hinweis.
- [x] **F12** (#519) – Hör-Ausgabe als Kapitel-Playlist mit `MediaSession`-/Android-Auto-Anbindung.
- [x] **F13** (#520) – PWA `share_target` und Android `ACTION_SEND`-Intent mit strenger URL-Prüfung.

### Phase 4 – Oberfläche
- [x] **U1** (#521) – Kompakter mobiler Header (≥ 3 Storys oberhalb des Falzes bei `390×844`).
- [x] **U2** (#522) – Dichteschalter (`compact` / `comfortable` / `magazine`).
- [x] **U3** (#523) – Verschlankte Story-Karten mit Verlagszahl und max. einer Zusatzinfo.
- [x] **U4** (#524) – Onboarding ≤ 3 Schritte, überspringbar, sofortige Story-Pool-Anzeige ohne Abos.
- [x] **U5** (#525) – Desktop-Lesespalte (`DesktopReadingPane.tsx`) mit vollständiger Tastaturbedienung.
- [x] **U6** (#526) – WCAG 2.2 AA (`axe`), 200 % Schriftgröße ohne Overflow, Fokus-Rückgabe, `prefers-reduced-motion`.

### Phase 5 – Qualität & Release-Vorbereitung `0.5.0`
- [x] **Q1** (#527) – E2E-Suite `e2e/audit-features.spec.ts` (F1–F4, F9, Offline, Pool-Ausfall, v5→v7-Migration) inkl. Bugfix in `usePreferences.ts`.
- [x] **Q2** (#528) – Initial JS ≤ 180 KiB (`177,1 KiB` gzip), LCP `< 2,0 s` (`1772 ms`), CLS `< 0,05` (`0`).
- [x] **Q3** (#529) – 6-Sprachen-Vollständigkeitstest (`completeness.test.ts`) und Bereinigung letzter DE-Ternaries.
- [x] **Q4** (#530) – Release-Vorbereitung `0.5.0` / Code `17`, `CHANGELOG.md`, `datenschutz.md` Version 1.1, Website & Store-Texte.
- [x] **Q5** (#531) – Menschliche Checkliste in [OFFEN.md](OFFEN.md) finalisiert.

### Phase 6 – Aufräumen
- [x] **C1** (#532) – 35 gemergte Remote-Branches geprüft und gelöscht.
- [x] **C2** (#533) – `knip.json`, abhängigkeitsfreies `npm run lint:unused` in CI und 5 tote Exporte entfernt.
- [x] **C3** (#534) – 5 große Quelldateien (`server.ts`, `deviceSync.ts`, `rssParser.ts`, `MediaView.tsx`, `ArticleReaderModal.tsx`) in Module `< 500` Zeilen aufgeteilt; statische Dateiauslieferung gegen Path-Injection gehärtet (CodeQL grün).
- [x] **C4** (#535) – Doku-Drift korrigiert (`README.md`, `docs/README.md`, `docs/store/next-steps.md`, `.gemini/settings.json`) und `check-docs-metrics.mjs` um Komponententests erweitert.
- [x] **C5** (#536) – Veraltete `benchmark-72`-Dateien entfernt (in Git-Historie archiviert), Links & `REUSE.toml` aktualisiert.
- [x] **C6** (#537) – Sync-QR als deklaratives React-`<svg>` ohne `dangerouslySetInnerHTML`, Biome-Deprecation behoben (0 Fehler, 0 Warnungen).
- [x] **C7** (dieser PR) – `README.md` gestrafft, Abschlussmessung in [BASELINE.md](BASELINE.md) dokumentiert, `PLAN.md` als Abschlussnotiz geführt.

## Definition of Done

- [x] `npm run verify`, `npm run lint:unused`, `npm run reuse:check`, `npm run test:e2e` (47/47), `perf-audit --enforce --runs=3`, `npm --prefix apps/website run verify` und Android-Gradle-Tests (`android-test-apk.yml` in GitHub CI) grün. Lokales Android-SDK/JDK 21 fehlt (begründet in [OFFEN.md](OFFEN.md#4-infrastruktur--entwicklungsumgebung)).
- [x] Neue Nutzer sehen ohne Konto und Abo-Auswahl sofort Nachrichten aus dem Pool (Flag `VITE_STORY_POOL` produktiv noch aus bis zur Rechtsprüfung, siehe [OFFEN.md](OFFEN.md#2-rechtliche-prüfung-vor-aktivierung-produktiver-flags)).
- [x] Endliche Tagesausgabe lässt sich in ≤ 5 Minuten beenden („Fertig für heute“).
- [x] Story-Vergleich funktioniert mit 0 eigenen Quellen (bei aktivem Pool).
- [x] Kein neuer personenbezogener Datenfluss ohne Doku (`docs/legal/datenschutz.md` Version 1.1, `README.md`, `apps/website`).
- [x] Abschlussbericht mit erledigten Punkten, offenen Punkten ([OFFEN.md](OFFEN.md)) und Vorher/Nachher-Werten ([BASELINE.md](BASELINE.md)).

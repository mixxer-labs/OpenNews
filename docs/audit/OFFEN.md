# Offene Punkte & Checkliste für den Menschen

Stand: 2026-12-27 · Release-Vorbereitung `0.6.0` (`versionCode=18`, nicht veröffentlicht)

Diese Checkliste bündelt alle Punkte, die **Secrets, externe Konten, echte Hardware, eine Rechtsprüfung oder eine optionale Paketinstallation** erfordern und daher nicht autonom im Repository abgeschlossen werden können.

## 1. Google Play Store & Veröffentlichung

- [ ] **News-Deklaration prüfen:** Die [News-Deklaration](https://support.google.com/googleplay/android-developer/answer/16189314) in der Google Play Console prüfen und OpenNews als Nachrichtenaggregator ohne Konto-/Abo-Pflicht mit sichtbaren Quellen und Originallinks angeben.
- [ ] **Closed Test (12 Tester / 14 Tage):** Bei einem privaten Google-Play-Entwicklerkonto, das nach dem `13.11.2023` erstellt wurde, vor Produktionsfreigabe einen geschlossenen Test mit mindestens 12 aktiven Testern über 14 zusammenhängende Tage durchführen.
- [x] **Store-Screenshots & AAB-Signierung (`alpha`):** Aktuelle `0.5.0`-Telefon-Screenshots (`1080 × 1920 px`, `de-DE/` und `en-US/`) liegen unter `docs/store/assets/screenshots/` und wurden per [`play-store-listing.yml`](https://github.com/mixxermannipro/OpenNews/actions/runs/52116386444) (`mode=sync`, Edit `01442155151471038323`) zusammen mit den DE-/EN-Texten hochgeladen; Website- & README-Screenshots unter `apps/website/public/screenshots/` wurden aktualisiert. Das signierte Release-Bundle (`0.5.0`, `versionCode=17`, Commit `c843e45`) wurde per [`play-store-release.yml`](https://github.com/mixxermannipro/OpenNews/actions/runs/52116549163) in den `alpha`-Track (geschlossener Test) veröffentlicht und als GitHub Release [`v0.5.0`](https://github.com/mixxermannipro/OpenNews/releases/tag/v0.5.0) bereitgestellt.

## 2. Rechtliche Prüfung (vor Aktivierung produktiver Flags)

- [ ] **Story-Pool (`§§ 87f ff. UrhG`):** Rechtliche Prüfung des öffentlichen Story-Pools (`pool.json`, nur Titel, Link, Quelle, Zeit, Paywall-Hinweis) zum Presseleistungsschutzrecht abschließen, bevor `VITE_STORY_POOL=true` im Produktivbetrieb aktiviert wird (derzeit Default **aus** in Produktion).
- [x] **KI-Kennzeichnung (`Art. 50 AI Act`):** Konservativ geprüft und in [ENTWURF-KI-KENNZEICHNUNG.md](../legal/ENTWURF-KI-KENNZEICHNUNG.md) sowie `docs/legal/datenschutz.md` (Version `1.2`) und `apps/website/src/Page.tsx` einheitlich umgesetzt (`KI-erstellt` + Herkunft vs. `Lokal (ohne KI)`, Per-Anbieter-Einwilligung, Proxy `no-store`/no-log, ML Kit Terms & lokales Feedback). *Hinweis: technische/regulatorische Umsetzung, keine formale anwaltliche Rechtsberatung nach RDG.*
- [x] **Datenschutzerklärung & Impressum:** Version `1.2` (`2026-12-27`, `docs/legal/datenschutz.md`) und Website-Spiegel (`apps/website/src/Page.tsx`) synchron aktualisiert und mit den Play-Data-Safety-Hinweisen in `docs/release/0.6.0.md` abgeglichen.

## 3. Echte Hardware & optionale Dienste

- [x] **Android-Emulator-Test (`cleancheck`, API 36) & lokaler Gradle-Build (`0.6.0`, `versionCode=18`):** Lokal mit Temurin JDK 21 (`~/.local/share/jdks/temurin-21`) und Android SDK (`~/Android/sdk`) erfolgreich `npm run android:sync`, `./gradlew testDebugUnitTest` (**32/32** in `OpenNewsAndroidUnitTests`, 0 Fehler) und `./gradlew assembleDebug` (70 MB APK) ausgeführt. Auf AVD `cleancheck` (API 36, `-gpu host`) sauber installiert, Kaltstart **`548 ms`** (`Status: ok`), `LocalAI`-Plugin registriert, Edge-to-Edge-Onboarding per Screenshot geprüft, **0 Abstürze / 0 ANRs** im Logcat. **Weiterhin offen (echte Hardware):** Android Auto im Fahrzeug, Haptik, mehrtägiges Benachrichtigungsbudget, **Gemini Nano (`LocalAI`) auf Pixel 9/10 und einem Nicht-Nano-Gerät** sowie Desktop-Chrome mit aktivierter Built-in-KI.
- [ ] **Optionaler Sofort-Push (`VITE_FCM_TOPIC_PUSH=false`):** Falls gewünscht, Firebase-Projekt anlegen, `google-services.json` lokal/per CI-Secret bereitstellen und das gemeinsame FCM-Topic aktivieren. Ohne Konfiguration bleibt der lokale `JobScheduler`-Monitor aktiv.

## 4. Infrastruktur & Entwicklungsumgebung

- [ ] **GitHub-Actions-Cron (Story-Pool):** Der Workflow `.github/workflows/story-pool.yml` (`*/30 * * * *`) kann sich zeitlich verzögern und wird von GitHub nach 60 Tagen Repo-Inaktivität automatisch pausiert; bei Bedarf manuell reaktivieren.
- [x] **Lokales Android SDK / JDK 21:** Lokal vorhanden unter `~/Android/sdk` (API 34–37, AVD `cleancheck`) und `~/.local/share/jdks/temurin-21` (nicht im Standard-`PATH` gesetzt, daher explizit über `ANDROID_HOME` und `JAVA_HOME` angesprochen).
- [ ] **Optionale Installation von `knip`:** Gemäß Regel 7 (keine Paketinstallation ohne Freigabe) wurde `knip` nicht installiert. In C2 wurde `knip.json` plus der abhängigkeitsfreie Check `npm run lint:unused` (`scripts/check-unused-exports.mjs`) ergänzt; bei Bedarf kann `knip` manuell als `devDependency` ergänzt werden.
- [x] **Ungenutzte Dependency-Kandidaten (`autoprefixer`, `dotenv`):** In PR #539 per `npm uninstall autoprefixer dotenv && npm run notices:generate` entfernt (`THIRD_PARTY_NOTICES.md`: 118 Produktionspakete).

## 5. Remote-Branches (Audit in C1 abgeschlossen)

- [x] **35 veraltete Remote-Branches bereinigt:** Alle 35 Remote-Branches wurden per `gh pr list --state merged --limit 300 --json headRefName` als nachweislich gemergt bestätigt und entfernt. Auf `origin` verbleibt ausschließlich `main` (und es blieben keine ungemergten Branches offen; der Branch `pool` entsteht erst beim ersten Lauf von `.github/workflows/story-pool.yml`).

# Offene Punkte & Checkliste für den Menschen

Stand: 2026-12-27 · Release-Vorbereitung `0.5.0` (`versionCode=17`)

Diese Checkliste bündelt alle Punkte, die **Secrets, externe Konten, echte Hardware, eine Rechtsprüfung oder eine optionale Paketinstallation** erfordern und daher nicht autonom im Repository abgeschlossen werden können.

## 1. Google Play Store & Veröffentlichung

- [ ] **News-Deklaration prüfen:** Die [News-Deklaration](https://support.google.com/googleplay/android-developer/answer/16189314) in der Google Play Console prüfen und OpenNews als Nachrichtenaggregator ohne Konto-/Abo-Pflicht mit sichtbaren Quellen und Originallinks angeben.
- [ ] **Closed Test (12 Tester / 14 Tage):** Bei einem privaten Google-Play-Entwicklerkonto, das nach dem `13.11.2023` erstellt wurde, vor Produktionsfreigabe einen geschlossenen Test mit mindestens 12 aktiven Testern über 14 zusammenhängende Tage durchführen.
- [ ] **Store-Screenshots & AAB-Signierung:** Aktuelle Telefon-Screenshots (`1080 × 1920 px`, `de/` und `en/`) lokal unter `build/android-release/screenshots-<datum>/` erzeugen und das signierte Release-Bundle (`npm run android:release -- 17`, Prüfung per `node scripts/verify-android-artifact.mjs --file build/android-release/OpenNews-17.aab`) im Internal-/Closed-Testing-Track hochladen.

## 2. Rechtliche Prüfung (vor Aktivierung produktiver Flags)

- [ ] **Story-Pool (`§§ 87f ff. UrhG`):** Rechtliche Prüfung des öffentlichen Story-Pools (`pool.json`, nur Titel, Link, Quelle, Zeit, Paywall-Hinweis) zum Presseleistungsschutzrecht abschließen, bevor `VITE_STORY_POOL=true` im Produktivbetrieb aktiviert wird (derzeit Default **aus** in Produktion).
- [ ] **KI-Kennzeichnung (`Art. 50 AI Act`):** Rechtliche Prüfung der Kennzeichnungstexte („KI-generiert“) und Quellenbeleg-Hinweise für BYOK-/lokale KI-Zusammenfassungen und Fragen zur Story (wirksam seit `02.08.2026`).
- [ ] **Datenschutzerklärung & Impressum:** Version `1.1` (`2026-12-27`, `docs/legal/datenschutz.md`) vor Einreichung gegen Live-Betreiberdaten im Impressum und die Data-Safety-Angaben in der Play Console abgleichen.

## 3. Echte Hardware & optionale Dienste

- [ ] **Test auf echtem Android-Gerät & Android Auto:** Benachrichtigungsbudget (inkl. Ruhezeiten), Haptik, `ACTION_SEND`-Share-Intent, Homescreen-Widget, TTS-Hör-Ausgabe mit Kapiteln (`MediaSession`) und Android-Auto-Integration auf echter Hardware prüfen.
- [ ] **Optionaler Sofort-Push (`VITE_FCM_TOPIC_PUSH=false`):** Falls gewünscht, Firebase-Projekt anlegen, `google-services.json` lokal/per CI-Secret bereitstellen und das gemeinsame FCM-Topic aktivieren. Ohne Konfiguration bleibt der lokale `JobScheduler`-Monitor aktiv.

## 4. Infrastruktur & Entwicklungsumgebung

- [ ] **GitHub-Actions-Cron (Story-Pool):** Der Workflow `.github/workflows/story-pool.yml` (`*/30 * * * *`) kann sich zeitlich verzögern und wird von GitHub nach 60 Tagen Repo-Inaktivität automatisch pausiert; bei Bedarf manuell reaktivieren.
- [ ] **Lokales Android SDK / JDK 21:** In dieser Arbeitsumgebung fehlen `ANDROID_HOME`/`ANDROID_SDK_ROOT` und JDK 21 (nur OpenJDK 25 vorhanden). Android-JUnit-Tests und Debug-APK-Builds werden stattdessen über `.github/workflows/android-test-apk.yml` in GitHub Actions verifiziert.
- [ ] **Optionale Installation von `knip`:** Gemäß Regel 7 (keine Paketinstallation ohne Freigabe) wurde `knip` nicht installiert. In C2 wurde `knip.json` plus der abhängigkeitsfreie Check `npm run lint:unused` (`scripts/check-unused-exports.mjs`) ergänzt; bei Bedarf kann `knip` manuell als `devDependency` ergänzt werden.
- [ ] **Ungenutzte Dependency-Kandidaten (`autoprefixer`, `dotenv`):** Beide Pakete haben laut Prüfung in C2 keine Aufrufer im Code und keine transitiven Nutzer in `package-lock.json`. Um `package-lock.json` nicht ohne `npm uninstall` manuell umzuschreiben, bei Gelegenheit manuell `npm uninstall autoprefixer dotenv && npm run notices:generate` ausführen.

## 5. Remote-Branches (Audit in C1 abgeschlossen)

- [x] **35 veraltete Remote-Branches bereinigt:** Alle 35 Remote-Branches wurden per `gh pr list --state merged --limit 300 --json headRefName` als nachweislich gemergt bestätigt und entfernt. Auf `origin` verbleibt ausschließlich `main` (und es blieben keine ungemergten Branches offen; der Branch `pool` entsteht erst beim ersten Lauf von `.github/workflows/story-pool.yml`).

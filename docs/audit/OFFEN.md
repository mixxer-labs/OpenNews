# Offene Punkte & Checkliste für den Menschen

Stand: 2026-12-27

## Lokale Umgebung / Infrastruktur

- [ ] **Android Gradle-Tests & Build:** In dieser Umgebung ist kein Android SDK (`ANDROID_HOME`/`ANDROID_SDK_ROOT` nicht gesetzt) und kein JDK 21 (nur OpenJDK 25) installiert. Android-Unit-Tests und Debug-APK werden über den GitHub-Actions-Workflow `.github/workflows/android-test-apk.yml` geprüft.
- [ ] **Rechtsprüfung Story-Pool:** Vor Produktionsaktivierung (`VITE_STORY_POOL=true`) rechtliche Prüfung zum Presseleistungsschutzrecht (§§ 87f ff. UrhG) abschließen.
- [ ] **KI-Kennzeichnung (Art. 50 AI Act):** Rechtliche Prüfung der Kennzeichnungstexte für BYOK-/lokale KI-Zusammenfassungen und Story-Fragen (seit 02.08.2026 wirksam).
- [ ] **GitHub-Actions-Cron (Story-Pool):** GitHub-Cron-Jobs können sich verzögern und werden nach 60 Tagen Repo-Inaktivität automatisch pausiert.
- [ ] **Play Console News-Deklaration:** [News-Deklaration](https://support.google.com/googleplay/android-developer/answer/16189314) in der Google Play Console prüfen.
- [ ] **Play Console Closed Test:** Bei privatem Entwicklerkonto (erstellt nach 13.11.2023) ist ein Closed Test mit 12 Testern über 14 Tage vor Produktion nötig.
- [ ] **Test auf echtem Android-Gerät & Android Auto:** Push-Verhalten, Haptik, Share-Intent, Widget, TTS-Hör-Ausgabe und Android-Auto-Integration auf echter Hardware prüfen.
- [ ] **Optionaler Sofort-Push (FCM-Topic):** Falls aktiviert werden soll, Firebase-Projekt einrichten und Konfigurationsdaten bereitstellen (Feature bleibt bis dahin hinter Flag `VITE_FCM_TOPIC_PUSH=false`).

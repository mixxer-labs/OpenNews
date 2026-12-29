# Aufgaben für den Owner (Hardware, Secrets, Konten, Rechtsprüfung)

Diese Punkte können im autonomen Lauf ohne Hardware, Secrets oder Konto-Rechte nicht direkt erledigt werden:

1. **Android-Emulator / echtes Gerät (Basislinie & Abnahme):** Lokal sind weder JDK 21 noch Android SDK/`adb`/Emulator installiert. Bitte auf einem echten Gerät (und API-36-Emulator mit 16-KB-Seitengröße) prüfen: Kaltstart, Zeit bis erste Story (1. und 2. Start), Flugmodus-Start, Scroll-Jank, Process Death, Rotation, Predictive Back, Edge-to-Edge, Foldable, TalkBack, 200 % Schrift, Lockscreen-Audio und Offline-Übersetzung.
2. **Release-AAB lokal signieren & Größe messen:** Mit JDK 21, Android SDK und lokalem Upload-Keystore `npm run android:release` ausführen und `build/android-release/OpenNews-<code>.aab` mit `bundletool` prüfen (`PAGE_ALIGNMENT_16K`, Download-Größe).
3. **GitHub Auto-Merge für Dependabot:** Der Check `Dependabot Auto-Merge` schlägt fehl mit `Auto merge is not allowed for this repository (enablePullRequestAutoMerge)`. Optional in den Repository-Einstellungen aktivieren.
4. **Google Play Release (`alpha`):** Falls die Release-Secrets oder Berechtigungen fehlen oder nach `0.7.0` (versionCode 19) manuell ausgelöst werden soll, `play-store-release.yml` ausschließlich mit Track `alpha` starten (nie Beta/Produktion).
5. **Rechtliche & Store-Prüfung:** Datenschutzerklärung (`docs/legal/datenschutz.md`), Data-Safety-Formular (insb. ML Kit `translate` / `genai-summarization`), Betreiber-/Kontaktdaten sowie Volltext-/Quellenrechte vor öffentlicher Freigabe gegenprüfen.

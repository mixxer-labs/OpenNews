# Aufgaben für den Owner (Hardware, Secrets, Konten, Rechtsprüfung)

Diese Punkte können im autonomen Lauf ohne Hardware, Secrets oder Konto-Rechte nicht direkt erledigt werden:

## Was ohne dich läuft (Stand 2026-12-31)

| Schritt | Läuft automatisch über | Nachweis |
| --- | --- | --- |
| Signatur der Release-AAB | `play-store-release.yml` mit `SIGNING_KEYSTORE_BASE64`, `SIGNING_KEY_ALIAS`, `SIGNING_STORE_PASSWORD`, `SIGNING_KEY_PASSWORD` | Play-Läufe 27.–29.12. alle `success` |
| Upload in den Play-Track `alpha` | `release-auto.yml` startet `play-store-release.yml` bei einem Release-Commit auf `main` | derselbe Nachweis |
| Deploy der Web-App | Cloudflare-Pages-Git-Integration, zusätzlich `web-deploy.yml` wenn `CLOUDFLARE_API_TOKEN` gesetzt ist | `deploy-verify.yml` prüft `version.json` live |
| Prüfsummen, Attestierung, Release-Notes | derselbe Release-Lauf | GitHub-Release mit `SHA256SUMS.txt` und Sigstore |

Die Secrets sind gesetzt und bleiben unverändert; Agenten lesen und ändern sie nie. **Nur der Play-Track `production` bleibt manuell** (`Play Store Release` mit `track = production`), dazu die Play-Console-Erklärungen und alles, was Kontorechte oder Hardware braucht.


1. **Android-Emulator / echtes Gerät (Basislinie & Abnahme `v0.7.0`):** Lokal sind weder JDK 21 noch Android SDK/`adb`/Emulator installiert. Bitte `v0.7.0` (`versionCode=19`) aus dem Google-Play-`alpha`-Track auf einem echten Gerät (und API-36-Emulator mit 16-KB-Seitengröße) prüfen: Kaltstart, Zeit bis erste Story (< 1 s beim 2. Start), Flugmodus-Start, Scroll-Jank, Process Death, Rotation, Predictive Back, Edge-to-Edge, Foldable, TalkBack, 200 % Schrift, Lockscreen-Audio (Anruf-Pause/Resume) und Offline-Übersetzung.
2. **Play-Console-Vorabtestbericht (R8-Prüfung):** Da `0.7.0` erstmals mit R8 (`minifyEnabled`) und `shrinkResources` gebaut wurde (`app-release.aab`: `33,0 MB`, `-6,2 %` gegenüber `v0.5.0`), bitte den Pre-Launch Report und Android Vitals im `alpha`-Track auf fehlende ProGuard-Regeln (ML Kit, Firebase-Opt-out, Capacitor-Plugins) prüfen.
3. **16-KB- & Manifest-Sichtprüfung (optional lokal):** Das signierte `v0.7.0`-AAB vom GitHub Release [v0.7.0](https://github.com/mixxer-labs/OpenNews/releases/tag/v0.7.0) mit `bundletool dump config/manifest` (`PAGE_ALIGNMENT_16K`) prüfen.
4. **GitHub Auto-Merge für Dependabot:** Der Check `Dependabot Auto-Merge` schlägt fehl mit `Auto merge is not allowed for this repository (enablePullRequestAutoMerge)`. Optional in den Repository-Einstellungen aktivieren.
5. **Rechtliche & Store-Prüfung:** Datenschutzerklärung (`docs/legal/datenschutz.md`), Data-Safety-Formular (insb. ML Kit `translate` / `genai-summarization`), Betreiber-/Kontaktdaten sowie Volltext-/Quellenrechte vor öffentlicher Promotion in Beta/Produktion gegenprüfen.
6. **Status Play Store `alpha`:** Bereits automatisch veröffentlicht über `play-store-release.yml` Run [52540924321](https://github.com/mixxer-labs/OpenNews/actions/runs/52540924321) (`track=alpha`, `version_bump=none`, `v0.7.0`, `versionCode=19`). Promotion nach Beta/Produktion erfolgt ausschließlich manuell durch den Owner.

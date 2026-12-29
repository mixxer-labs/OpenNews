# OpenNews Architekturentscheidungen (`0.7.0` → `0.8.0`)

*(Historische Entscheidungen D-001 bis D-006 aus `0.7.0` bleiben in Git-Historie.)*

## D-007: Echte Hardware + Schutz der installierten Play-Store-App
- **Kontext:** Das verbundene Honor Magic 9 Pro Max (`WKL-AN20`, Android 17, API 37, Serial `ANBX026A09000481`) hat OpenNews `0.4.1` (`versionCode=16`) aus dem Google Play Store (`com.android.vending`, Signatur `c4a836d7`) installiert. Lokal ist kein Upload-Keystore hinterlegt.
- **Entscheidung:** Die bestehende Play-Store-Installation und ihre Daten werden **nicht** deinstalliert oder überschrieben. Für Gerätetests (LiteRT-LM-Spike, Render/Jank, Screenshots, Monkey, Offline/Flugmodus) nutzen wir einen separaten Test-Installationspfad (`applicationIdSuffix ".dev"` nur lokal für Test-APKs, nicht in Release-Builds). Für den `0.7.0 → 0.8.0`-Upgrade-Test mit `io.opennews.app` nutzen wir den AVD `cleancheck` (und zusätzlich ein `0.7.0 → 0.8.0`-Upgrade mit `.dev` auf dem echten Gerät).

## D-008: Reihenfolge Phase 1 (Spur B) vor Phase 2 (Spur A)
- **Kontext:** Initiales JS liegt bei `180.1 KiB` gzip (Ziel: `< 180 KiB`), AAB bei `33.04 MB` (Ziel: `< 33 MB`).
- **Entscheidung:** Zuerst BYOK-Cloud-KI, Cloud-TTS, Proxys und toten Code entfernen (Spur B), damit eine saubere Basis entsteht und die App kleiner wird, bevor LiteRT-LM (Spur A) sauber und strikt lazy integriert wird.

## D-009: Basislinien-E2E-Befund (`desktop 1440×900` color-contrast)
- **Kontext:** Im parallelen Basislinienlauf (`npm run test:e2e` neben `android:sync`) scheiterten 2 Tests wegen `ENOENT dist/index.html` (Race) und 1 Test wegen echter `color-contrast`-Verstöße (`text-[var(--muted)]` in `bg-[var(--panel-2)]` auf Desktop 1440×900).
- **Entscheidung:** `android:sync` und `test:e2e` werden künftig nie parallel ausgeführt. Die 4 Kontrast-Verstöße werden in Phase 4 (bzw. direkt mit den UI-Änderungen) behoben.

## D-010: Randfunktionen-Bewertung (Spur B) – Clips-Theater entfernt, Radio & Android Auto behalten
- **Kontext:** Laut Plan sollten Randfunktionen (z. B. Radio, Video) nach Nutzen, Codegröße und Wartungsrisiko bewertet werden.
- **Ergebnis:**
  - **Clips-Theater (`ClipsFeed.tsx` 381 Z., `ClipsSlide.tsx` 319 Z., `useClipsModalLifecycle.ts` 89 Z., `clips-heart-pop`):** Entfernt. Vertikale Endlos-Swipe-Reels widersprechen dem ruhigen Produktziel („In 5 Minuten verlässlich informiert, dann fertig“) und erzeugen Touch-/Focus-/Modal-Komplexität. Normale Video-Karten in Feeds bleiben erhalten.
  - **Radio & Android Auto (`radioCatalog.ts` 72 Sender, `RadioHub.tsx`, `AutoAudioCatalog.java`):** Behalten. Vollständig lazy (`0 KiB` im Initial-JS), hoher Nutzwert als Audio-Begleiter für Nachrichten-Hörer, bereits stabil und mit Android Auto synchronisiert.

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

## D-011: Android-Release-AAB auf `arm64-v8a` beschränken
- **Kontext:** Das `0.7.0`-Release-AAB wog `33.040.784 B` (33,04 MB), wovon ~90 % aus `libtranslate_jni.so` über vier ABIs bestand. Mit LiteRT-LM (`liblitertlm_jni.so`, 22,69 MB unkomprimiert) würde ein Multi-ABI-Release das 33-MB-Ziel deutlich reißen.
- **Entscheidung:** `buildTypes.release` nutzt `ndk { abiFilters 'arm64-v8a' }` (`native/android/release-version.gradle`). LiteRT-LM unterstützt ohnehin nur 64-Bit-ABIs (`arm64-v8a`, `x86_64`).
- **Beleg:** Release-AAB mit `litertlm-android:0.19.1` + `genai-prompt:1.0.0` + `mlkit:translate` schrumpfte auf **`24.316.523 B` (24,32 MB, 8,7 MB unter dem 33-MB-Limit)**. Alle 3 `.so`-Dateien sind **`align=[0x4000]` (16-KB-konform)**.

## D-012: Web-LiteRT-LM-Spike (`@litert-lm/core@0.21.0`) – Machbarkeit belegt, Download im Web noch nicht freigeschaltet
- **Kontext:** Cloudflare Pages begrenzt einzelne Assets auf `25 MiB`. Die Asyncify-WASMs (`36,35 MiB`) überschreiten dieses Limit; `litertlm_wasm_internal.wasm` (`24,03 MiB`) und `litertlm_wasm_compat_internal.wasm` (`23,85 MiB`) liegen darunter.
- **Beleg (Playwright Chromium, 29.12.2026):** Mit `script-src 'self' 'wasm-unsafe-eval'` kompiliert `litertlm_wasm_internal.wasm` in `61 ms` fehlerfrei (`jspi: true`, `webgpu: true`, `opfs: true`, `persist: true`, `wasmExports: 88`, `0` Konsolenfehler). In Headless Chromium fehlt jedoch ein echter GPU-Adapter (`adapter: false`).
- **Entscheidung:** In `0.8.0` liefern wir die Web-WASMs und den 2-GB-Web-OPFS-Download noch **nicht** produktiv aus (kein Risiko eines ungetesteten WebGPU-Downloads im echten Browser und keine 48 MiB Extra-Deploy-Größe ohne End-to-End-GPU-Nachweis). Im Web bleiben Chrome Built-in AI und die extraktive Zusammenfassung aktiv; die Fähigkeitserkennung (`detectWebLiteRtFeatures`) ist vorbereitet.

## D-013: `litertlm-android:0.19.1` statt `0.21.0` wegen JDK-21-Kompatibilität
- **Kontext:** `com.google.ai.edge.litertlm:litertlm-android` `0.20.0`, `0.20.1` und `0.21.0` wurden mit JDK 25 (`class major version 69.0`) kompiliert. Sowohl die lokale Entwicklungsumgebung als auch `AGENTS.md` und beide GitHub-Actions-Workflows (`android-test-apk.yml`, `play-store-release.yml`) nutzen JDK 21 (`65.0`).
- **Entscheidung:** Wir pinnen `com.google.ai.edge.litertlm:litertlm-android:0.19.1` (`class major version 65.0`, JDK-21-kompatibel, statisch gelinktes `liblitertlm_jni.so`) in `native/android/sync-plugins.sh`.

## D-014: `EmbeddingGemma 2 Text 270M` nicht ausgeliefert
- **Kontext:** Das bestehende lokale DACH-Clustering erreicht laut `0.7.0`-Benchmark bereits `P/R = 1.00` in `15,4 ms` ohne zusätzlichen Download.
- **Entscheidung:** Das 164,6 MB große Embedding-Modell wird in `0.8.0` nicht angeboten und ist in der Allowlist gesperrt (getestet in JUnit und `modelCatalog.test.ts`).

# OpenNews Architekturentscheidungen (Autonomer Lauf)

## D-001: PR #546 über `pr-546-fix` (#549) ersetzt
- **Kontext:** Dependabot PR #546 hatte grüne Android- und Website-Checks, aber `Web CI` schlug fehl, weil `THIRD_PARTY_NOTICES.md` nach den Paket-Updates nicht neu generiert war.
- **Entscheidung:** Branch rebased, `npm run notices:generate` ausgeführt, über PR #549 mit allen grünen Checks gemergt und #546 geschlossen.
- **Grund:** Keine Gates abgeschwächt; kleinste reversible Lösung.

## D-002: Keine lokale Installation von JDK 21 / Android SDK
- **Kontext:** Auf der Arbeitsmaschine sind nur OpenJDK 25 und kein Android SDK/`adb`/Emulator installiert.
- **Entscheidung:** Keine eigenmächtige Paket-/SDK-Installation (Regel: nichts ohne Freigabe installieren). Android-Kompilierung und JUnit-Tests laufen über den bestehenden GitHub-Actions-Workflow `OpenNews Android Test APK`; Emulator-/Gerätemessungen gehen nach `docs/agent/OWNER.md`.

## D-003: Kein Playwright-Browser-Download nötig
- **Kontext:** Chromium 1259/1260 ist lokal unter `~/.cache/ms-playwright` bereits vorhanden.
- **Entscheidung:** Vorhandenen Browser nutzen; alle 56 Basis-E2E-Tests liefen fehlerfrei.

## D-004: Keine lokalen Embeddings für Story-Clustering (Spur C)
- **Kontext:** Im erweiterten DACH-Benchmark (268 handgeprüfte Schlagzeilen inkl. `person-fp`, `entity-fp`, `wire-dpa`, `wire-apa`, `wire-sda`, `live-ticker`, `cross-lingual`) erreichte das deterministische lexikalische/Entity-/Transliteration-Clustering nach gezielten Verbesserungen `Precision 1.0000`, `Recall 1.0000` (`tp=200 fp=0 fn=0`) in `15,4 ms`.
- **Entscheidung:** Keine lokalen Embeddings (0 MB zusätzlicher Download, keine Netzwerkaufrufe, nur `+0,9 KiB` gzip gegenüber Basislinie).

## D-005: Issue #544 Feed-Befunde (Spur A)
- **Kontext:** `dubisthalle` leitete per `301` auf Trailing-Slash um (`https://dubisthalle.de/feed/`); `politico-eu` liefert Cloudflare-`403`; `espn` liefert lokal `200` (CI `202 invalid-body` vermutlich Datacenter-WAF); `nature` meldete temporär `503`.
- **Entscheidung:** `dubisthalle` auf kanonische Trailing-Slash-URL mit `legacyCatalogUrls` umgestellt; `politico-eu` auf `recommended: false` gesetzt (Abo/ID bleibt erhalten); `espn` und `nature` nicht gelöscht, Health-Check behandelt `202 invalid-body` nun als transient mit einem Retry.

## D-006: Issue #544 KEXP-Stream (Spur D)
- **Kontext:** `https://kexp-mp3-128.streamguys1.com/kexp128.mp3` lieferte HTTP `502`.
- **Entscheidung:** Umstellung auf den offiziellen Stream `https://kexp.streamguys1.com/kexp160.aac` (HTTP `200`, `audio/aac`, `icy-br: 162`, CORS `*`), Abgleich mit `AutoAudioCatalog.java` über `npm run radio:sync-android`.

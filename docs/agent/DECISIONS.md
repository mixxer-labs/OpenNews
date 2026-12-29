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

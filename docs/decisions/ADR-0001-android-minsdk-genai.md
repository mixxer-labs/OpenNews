# ADR-0001: Laufzeitprüfung statt Anhebung von `minSdk` für ML Kit GenAI (Android)

- **Status:** Angenommen
- **Datum:** 2026-12-27

## Kontext

ML Kit GenAI (Gemini Nano über AICore: `genai-summarization`, `genai-prompt`) setzt Android API ≥ 26 voraus. Außerdem sind Funktionen wie `AgentRunner` oder Alpha-„Decisions“ derzeit experimentell. Das OpenNews-Android-Projekt soll auch auf älteren Geräten installierbar bleiben, und experimentelle APIs dürfen nicht im Release-Pfad landen.

## Optionen

1. **`minSdk` auf 26 anheben:** Schließt ältere Geräte aus und erfordert eine Play-Track-Migration.
2. **Laufzeitprüfung (`Build.VERSION.SDK_INT >= 26`) + Reflection-/Status-Fallback:** Ältere Geräte bleiben unterstützt; auf API ≥ 26 ohne AICore oder ohne kompatibles Modell liefert `LocalAI.status()` sauber `unavailable`.

## Entscheidung

Option 2: `minSdk` bleibt unverändert. `LocalAI.java` prüft zur Laufzeit `Build.VERSION.SDK_INT >= 26`, Vordergrund-Status und AICore-/Modellverfügbarkeit (`available | downloadable | downloading | unavailable`). Für Nicht-Englisch (insbesondere Deutsch) nutzt `LocalAI.generate()` den Prompt-Pfad (reflection-sicher gegen fehlendes `com.google.mlkit:genai-prompt`-Artefakt, bis die stabile Artifact-Version auf einem Android-SDK-Host gegengeprüft ist). Experimentelle APIs (`AgentRunner`, Alpha-Decisions) sind nicht im Release-Pfad enthalten und bleiben hinter einem deaktivierten `labs.*`-Konzept.

## Folgen

- Keine älteren Android-Geräte ausgeschlossen.
- Alle Geräte ohne Gemini Nano oder `minSdk < 26` fallen geräuschlos auf die extraktive Zusammenfassung (oder optional BYOK mit Zustimmung) zurück.
- Echte Hardware-Prüfung auf Pixel 9/10 und einem Nicht-Nano-Gerät steht in `docs/audit/OFFEN.md`.

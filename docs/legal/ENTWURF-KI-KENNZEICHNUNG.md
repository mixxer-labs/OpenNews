# Entwurf: KI-Kennzeichnung und Einwilligungstexte (Art. 50 AI Act)

> **Status:** ENTWURF zur juristischen Prüfung – **keine** finale Änderung an `docs/legal/datenschutz.md`.
> **Datum:** 2026-12-27 · **Bezug:** OpenNews `v0.6.0`

## 1. Zweck

Dieser Entwurf dokumentiert die in OpenNews `v0.6.0` verwendeten Kennzeichnungs- und Einwilligungstexte für KI-gestützte Funktionen (lokal auf dem Gerät, eigener Endpunkt oder optionaler BYOK-Cloud-Anbieter). Vor produktiver Veröffentlichung oder rechtlicher Finalisierung ist eine anwaltliche Prüfung erforderlich (siehe `docs/audit/OFFEN.md`).

## 2. Standard-Kennzeichnung an KI-Ausgaben

- **Kurzlabel:** „KI-erstellt“ (en: „AI-generated“, fr: „Généré par IA“, es: „Generado por IA“, it: „Generato da IA“, pt: „Gerado por IA“)
- **Herkunftszusatz:**
  - Lokal (Android): „Gemini Nano (auf diesem Gerät)“
  - Lokal (Desktop-Browser): „Browser-KI (auf diesem Gerät)“
  - Eigener Server: „Eigener KI-Endpunkt (<Host>)“
  - Cloud (BYOK): „<Anbieter> · <Modell> (direkt / über OpenNews-Proxy)“
- **Nicht-KI-Fallback:** „Lokaler Auszug (keine KI)“ / „Extraktive Zusammenfassung“

## 3. Einwilligungstext vor dem ersten Cloud-Aufruf (je Anbieter)

> „Gesendet werden nur Titel, gekürzter Artikeltext (max. 6.000 Zeichen) und deine Frage. Weg: direkt zum Anbieter *(oder: über OpenNews-Server-Proxy, ohne Speicherung und ohne Log)*."

Widerruf ist jederzeit im Transparenz-Center („Was passiert mit meinen Daten?“) sowie direkt in den KI-Einstellungen mit einem Klick möglich.

## 4. Prüfpunkte für die Rechtsberatung

1. Reicht das Kurzlabel „KI-erstellt“ + Herkunft für Art. 50 Abs. 2 / Abs. 4 EU AI Act bei Nachrichtenzusammenfassungen?
2. Sind die Hinweise zum OpenAI-Web-Proxy (zustandsloser Durchgang ohne Logging) in der Datenschutzerklärung (`docs/legal/datenschutz.md`) und den Google-Play-Data-Safety-Angaben konsistent darzustellen?
3. Müssen Hinweise zu den ML Kit GenAI Additional Terms (Android Gemini Nano) für Endnutzer verlinkt werden?
4. Ist die lokale Speicherung von „Ist das falsch? Melden“-Hinweisen (ohne Übertragung) hinreichend klar abgegrenzt?

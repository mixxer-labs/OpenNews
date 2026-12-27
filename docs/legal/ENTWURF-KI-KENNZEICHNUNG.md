# KI-Kennzeichnung und Einwilligungstexte (Art. 50 EU AI Act)

> **Status:** **Geprüft und in `docs/legal/datenschutz.md` (Version 1.2) umgesetzt.**
> **Datum:** 2026-12-27 · **Bezug:** OpenNews `v0.6.0`
> **Hinweis:** Konservative technisch-regulatorische Konformitätsprüfung durch das Projektteam (ersetzt formal keine anwaltliche Rechtsberatung nach RDG).

## 1. Zweck

Dokumentation der in OpenNews `v0.6.0` umgesetzten Kennzeichnungs- und Einwilligungstexte für KI-gestützte Funktionen (lokal auf dem Gerät, eigener Endpunkt oder optionaler BYOK-Cloud-Anbieter) sowie der klaren Abgrenzung zu rein lokalen Verfahren ohne Sprachmodell.

## 2. Standard-Kennzeichnung an Ausgaben

- **Generative KI-Ausgaben:** „KI-erstellt“ (en: „AI-generated“, fr: „Généré par IA“, es: „Generado por IA“, it: „Generato da IA“, pt: „Gerado por IA“) — einheitlich in `ReaderSummaryDialog.tsx` und `ArticleQuestions.tsx`.
- **Herkunftszusatz:**
  - Lokal (Android): „Gemini Nano (auf diesem Gerät)“
  - Lokal (Desktop-Browser): „Browser-KI (auf diesem Gerät)“
  - Eigener Server: „Eigener KI-Endpunkt (<Host>)“
  - Cloud (BYOK): „<Anbieter> · <Modell> (direkt / über OpenNews-Proxy)“
- **Nicht-KI-Fallback (funktioniert auf jedem Smartphone & in Firefox/Safari):** „Lokal (ohne KI)“ / „Originalsätze“

## 3. Einwilligungstext vor dem ersten Cloud-Aufruf (je Anbieter)

> „Gesendet werden nur Titel, gekürzter Artikeltext (max. 6.000 Zeichen; Rückfragen bis 12.000, Transkripte bis 18.000) und deine Frage. Weg: direkt zum Anbieter *(oder: über OpenNews-Server-Proxy, ohne Speicherung und ohne Log)*."

Der Widerruf ist jederzeit mit einem Klick im Transparenz-Center („Was passiert mit meinen Daten?“) sowie direkt in den KI-Einstellungen möglich.

## 4. Entscheidungen zu den vier Prüfpunkten

| # | Prüfpunkt | Entscheidung & Umsetzung |
| --- | --- | --- |
| 1 | Reicht „KI-erstellt“ + Herkunft für Art. 50 Abs. 2 / Abs. 4 EU AI Act? | **Ja (konservativ umgesetzt):** Einheitliche Kennzeichnung „KI-erstellt“ + Ausführungsort/Anbieter/Weg; lokaler Nicht-KI-Fallback klar getrennt als „Lokal (ohne KI)“ / „Originalsätze“. |
| 2 | Konsistenz von Web-Proxy (`no-store`, kein Logging) mit Datenschutz & Play Data Safety? | **Umgesetzt:** `docs/legal/datenschutz.md` v1.2, `apps/website/src/Page.tsx` (DE+EN) und `docs/release/0.6.0.md` (Play-Data-Safety-Checkliste) sind exakt abgeglichen. |
| 3 | Verlinkung der Google ML Kit GenAI Additional Terms? | **Umgesetzt:** Direkte Links auf `developers.google.com/ml-kit/terms` und `developers.google.com/ml-kit/android-data-disclosure#genai` in `docs/legal/datenschutz.md` v1.2 und Website-Spiegel ergänzt. |
| 4 | Abgrenzung von „Ist das falsch? Melden“ (lokal ohne Übertragung)? | **Umgesetzt:** Explizit in `docs/legal/datenschutz.md` v1.2 und im UI („Lokal vorgemerkt“) festgehalten; keinerlei Netzwerkübertragung. |

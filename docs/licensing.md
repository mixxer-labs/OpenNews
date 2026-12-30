# Lizenzen

OpenNews steht unter der **MIT-Lizenz**, Copyright (c) 2026 Manuel Blasaditsch.
Der vollständige Text liegt in [LICENSE](../LICENSE).

## Was MIT abdeckt

Den Quellcode dieses Repositories: TypeScript/React, die Android-Hülle, Skripte,
Tests und die Projektdokumentation. Nutzung, Veränderung, Weitergabe und
kommerzielle Nutzung sind erlaubt, solange Copyright-Hinweis und Lizenztext
erhalten bleiben.

## Was MIT nicht abdeckt

- **Abhängigkeiten:** bleiben bei ihren Lizenzen (überwiegend MIT, dazu
  Apache-2.0, ISC, BSD, MPL-2.0). Vollständige Liste in
  [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
- **Schriften:** Schibsted Grotesk und Source Serif 4 unter SIL Open Font
  License 1.1.
- **Marke, Icons, fremde Logos und Screenshots:** siehe
  [TRADEMARKS.md](../TRADEMARKS.md) und die Pfadangaben in
  [REUSE.toml](../REUSE.toml).
- **Modelle:** werden zur Laufzeit geladen und behalten ihre Upstream-Lizenz
  (Gemma 4: Apache-2.0, LiteRT-LM: Apache-2.0).

## Verlauf

Bis einschließlich Commit `6ed1e17e434fdbfca55dd38a0d096944296685ea`
(`v0.8.0`) stand das Projekt unter `AGPL-3.0-or-later`. Diese Revisionen und
die bereits veröffentlichten Releases bleiben unter AGPL; die MIT-Lizenz gilt
ab dem Commit, der diese Datei einführt.

## Prüfung

`scripts/check-reuse.mjs`, `scripts/lib/licenseConsistency.mjs` und
`scripts/generate-third-party-notices.mjs` prüfen die Konsistenz in CI.

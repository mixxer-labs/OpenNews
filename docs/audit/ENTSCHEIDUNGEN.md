# Entscheidungen & Abweichungen

Dieses Dokument hält alle Architekturentscheidungen und begründeten Abweichungen während der Umsetzung von [`PLAN.md`](PLAN.md) fest.

| Datum | Aufgabe | Thema | Entscheidung & Begründung |
| --- | --- | --- | --- |
| 2026-12-27 | B0 | Git-Sign-off | Repo-lokal `git config user.name "Manuel Blasaditsch"` gesetzt, damit `git commit -s` DCO-konform signiert (`Signed-off-by: Manuel Blasaditsch <mixxermannipropvp@gmail.com>`). |
| 2026-12-27 | B0 | Suchtool | `rg` (ripgrep) ist in dieser Umgebung nicht installiert; stattdessen wird `git grep -n` genutzt. |
| 2026-12-27 | C2 | `knip` & Dependencies | `knip` wurde gemäß Regel 7 nicht ohne Freigabe installiert; `knip.json` liegt fertig vor, und `scripts/check-unused-exports.mjs` (abhängigkeitsfreier Scanner, da TypeScript 7.1.2 kein JS-Compiler-API `createSourceFile` mehr bietet) läuft als `npm run lint:unused` in der CI. `autoprefixer` und `dotenv` haben 0 Aufrufer und 0 transitive Abhängige, werden aber nicht manuell aus `package-lock.json` entfernt, um `npm ci`-Konsistenz nicht ohne `npm uninstall` zu gefährden (Vermerk in `OFFEN.md`). |

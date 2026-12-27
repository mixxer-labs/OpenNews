# Entscheidungen & Abweichungen

Dieses Dokument hält alle Architekturentscheidungen und begründeten Abweichungen während der Umsetzung von [`PLAN.md`](PLAN.md) fest.

| Datum | Aufgabe | Thema | Entscheidung & Begründung |
| --- | --- | --- | --- |
| 2026-12-27 | B0 | Git-Sign-off | Repo-lokal `git config user.name "Manuel Blasaditsch"` gesetzt, damit `git commit -s` DCO-konform signiert (`Signed-off-by: Manuel Blasaditsch <mixxermannipropvp@gmail.com>`). |
| 2026-12-27 | B0 | Suchtool | `rg` (ripgrep) ist in dieser Umgebung nicht installiert; stattdessen wird `git grep -n` genutzt. |

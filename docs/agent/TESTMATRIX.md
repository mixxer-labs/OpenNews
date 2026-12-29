# OpenNews Testmatrix (`0.8.0`)

Legende: `⬜` offen · `✅` bestanden (mit Beleg) · `❌` fehlgeschlagen · `⚠️` eingeschränkt / Begründung

## 1. Screens, Dialoge & Abläufe × Zustände / Viewports (Web / Playwright)

| Bereich | Hell/Dunkel | 390×844 | Tablet (768×1024) | 1440×900 | 200 % Schrift | Offline | Leer / Lädt / Fehler | 6 Sprachen (DE/EN/FR/ES/IT/PT) | axe (0 crit/serious) | Beleg |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Onboarding Wizard | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Heute (Home / Tagesausgabe) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Artikel-Reader + Zusammenfassung + Volltext | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Story-Detail / Quellenvergleich | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Entdecken & Suche | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Gespeichert (Warteschlange / Zitate / Algo) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Quellen-Manager & Custom Feed | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Audio / Radio / Vorlesen | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Einstellungen (allgemein, Design, Offline, Datenschutz) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Lokale KI-Modelle (Katalog, Download, Pause/Resume, Löschen, Meldeweg) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Backup Export/Import & RFC1918 Sync | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Command Palette & Shortcuts Modal | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| `prefers-reduced-motion` | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |
| Kein WebGPU (Firefox / WebKit-Fallback) | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | ⬜ | — |

## 2. Android-Gerätetests (Honor Magic 9 Pro Max `WKL-AN20`, API 37 + `cleancheck` Emulator)

| Szenario | Status | Messwert / Beleg |
| --- | --- | --- |
| Neuinstallation (R8 Release-Build) | ⬜ | — |
| Upgrade `0.7.0` → `0.8.0` mit gefülltem Profil (Abos, Lesezeichen erhalten, BYOK-Keys bereinigt) | ⬜ | — |
| Kaltstart (`am start -W`) & Zeit bis erste Story | ⬜ | — |
| Frame-Timing (`dumpsys gfxinfo`, < 5 % verspätete Frames) | ⬜ | — |
| Hell / Dunkel & 200 % Schriftgröße | ⬜ | — |
| Rotation & Predictive Back | ⬜ | — |
| Flugmodus / Offline-Start | ⬜ | — |
| Netzwechsel (WLAN ↔ mobil/offline) | ⬜ | — |
| Process Death (`am kill` + Resume) | ⬜ | — |
| LiteRT-LM E2B laden & deutsche Antwort auf Gerät | ⬜ | — |
| Abgebrochener Modell-Download & Fortsetzen (`Range`) | ⬜ | — |
| Voller Speicher / Speicherprüfung vor Download | ⬜ | — |
| Monkey-Test (`500` Events, 0 Crashes/ANRs) | ⬜ | — |
| 16-KB-Seitengröße (`zipalign -c -P 16 4` & `readelf -l` auf alle `.so`) | ⬜ | — |
| Visuelle Prüfung Screenshots (`read_file`) | ⬜ | — |

## 3. Live-Verifikation (Cloudflare Pages)

| Prüfung | Status | Beleg |
| --- | --- | --- |
| `https://opennews-app.pages.dev/version.json` zeigt `0.8.0` + Release-Commit | ⬜ | — |
| `https://opennews-app.pages.dev/app/version.json` zeigt `0.8.0` + Release-Commit | ⬜ | — |
| Live-App im Browser (CSP-Header, WASM, Modell-Download) | ⬜ | — |
| Produktwebsite live erreichbar & aktuell | ⬜ | — |

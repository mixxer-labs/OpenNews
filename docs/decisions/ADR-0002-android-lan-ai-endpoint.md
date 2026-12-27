# ADR-0002: Sicherheitsabwägung für eigene LAN-KI-Endpunkte unter Android

- **Status:** Angenommen
- **Datum:** 2026-12-27

## Kontext

Auf dem Desktop ist `http://localhost:11434` (Ollama) oder `http://localhost:1234` (LM Studio) Standard. Auf einem Android-Smartphone zeigt `localhost` jedoch auf das Telefon selbst, nicht auf den PC im Heimnetz. Nutzer, die einen lokalen KI-Server im LAN verwenden möchten, benötigen dort eine HTTPS-Adresse oder eine private RFC1918-Adresse.

## Optionen

1. **Unbeschränktes HTTP erlauben:** Risiko für Man-in-the-Middle-Angriffe und versehentliche Klartext-Übertragung in öffentlichen Netzen.
2. **Nur HTTPS ohne Ausnahme:** Schließt einfache lokale Ollama-/LM-Studio-Heimnetz-Setups ohne Reverse-Proxy auf Android aus.
3. **Standard: nur HTTPS; optionales Opt-in für private RFC1918-Adressen mit Warnhinweis:** Öffentliche HTTP-Adressen bleiben strikt blockiert. `localhost`/`127.0.0.1` auf Android löst einen klaren Hinweis aus.

## Entscheidung

Option 3 (`src/lib/ai/customEndpoint.ts`): Standardmäßig erlaubt Android für eigene KI-Endpunkte ausschließlich HTTPS. Nur wenn der Nutzer die Option „Privates Heimnetz-HTTP erlauben“ ausdrücklich aktiviert (`allowLanHttpOnAndroid: true`), werden RFC1918-IPv4-Adressen (`10.x`, `172.16–31.x`, `192.168.x`) mit sichtbarem Warnhinweis akzeptiert.

## Folgen

- Keine Klartext-API-Keys oder Artikeltexte über öffentliche Netze.
- Heimnetz-Nutzer mit Android können Ollama/LM Studio nach bewusster Bestätigung nutzen.
- Desktop-Verhalten (`http://localhost`, `http://127.0.0.1`, `http://::1`) bleibt unverändert einfach.

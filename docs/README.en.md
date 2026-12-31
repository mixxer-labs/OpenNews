<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="readme/hero-dark.svg">
  <img src="readme/hero-light.svg" width="100%" alt="OpenNews: news app for web and Android, no account, no ads, no tracking">
</picture>

# OpenNews

**Get finished. See every story from many sources. Track nobody.**

Open-source news app for the web (PWA) and Android: personalised on your device, no account, no ads, no tracking.

[![Release](https://img.shields.io/github/v/release/mixxer-labs/OpenNews?style=flat-square&label=release&color=30343d&logo=github&logoColor=white)](https://github.com/mixxer-labs/OpenNews/releases) [![CI](https://img.shields.io/github/actions/workflow/status/mixxer-labs/OpenNews/web-ci.yml?style=flat-square&label=CI&logo=githubactions&logoColor=white)](https://github.com/mixxer-labs/OpenNews/actions/workflows/web-ci.yml) [![License](https://img.shields.io/github/license/mixxer-labs/OpenNews?style=flat-square&label=license&color=30343d)](../LICENSE)

[Web app](https://opennews-app.pages.dev) · [Website](https://opennews-789.pages.dev) · [Releases](https://github.com/mixxer-labs/OpenNews/releases) · [Deutsche Fassung](../README.md)

</div>

OpenNews is a reading app, not a feed reader treadmill. Every morning and every evening you get a finite edition with a clear end: five, eight or fifteen stories, or three, five or ten minutes. Stories that several outlets cover are clustered into one card with the sources compared side by side.

## What you get

- **A finite edition:** morning and evening editions, a "since you were away" block after eight hours, an audio edition with chapters and a quiet mode.
- **One story, many sources:** duplicate clustering, perspective comparison, paywall hints with free alternatives, agency-text markers and blind spots.
- **Explainable ranking:** "why am I seeing this?" with sliders for recency, diversity and interests, plus "less like this" and followed stories that expire after 14 quiet days.
- **Your sources:** 196 preconfigured feeds in six languages, 29 starter packs, 72 HTTPS radio stations, OPML import and export, full-text search, offline copies and a share target.
- **On-device AI:** summaries, questions about a story and read-aloud all run locally — LiteRT-LM on Android, the built-in browser AI in Chrome and Edge, extractive methods everywhere else.
- **Privacy by design:** no account, no server profile, no cloud AI, no API keys. Everything stays on the device, with an optional local Wi-Fi sync between your own devices.

## Quick start

Requires **Node.js 22+** and npm 10+ (Android builds additionally need **JDK 21** and the **Android SDK**).

```bash
git clone https://github.com/mixxer-labs/OpenNews.git
cd OpenNews
npm ci
npm run dev          # web app + Express API on http://localhost:3000
npm run verify       # lint, licenses, tests, build, budgets, Pages and docs
```

## Documentation

The German [README](../README.md) is the authoritative description; it lists the full feature set, the platform status, the test matrix and the documentation index. Architecture decisions live in [agent/DECISIONS.md](agent/DECISIONS.md), the privacy policy in [legal/datenschutz.md](legal/datenschutz.md), and the security model in [SECURITY.md](../SECURITY.md).

## License

Free and open-source software under the **MIT license** ([LICENSE](../LICENSE)). Copyright (c) 2026 Manuel Blasaditsch. Up to commit `d6cd0de2ab7fe5c97678fc9a04e62d2ee5dcd839` the project was additionally available under [Apache-2.0](../LICENSES/Apache-2.0.txt). Brand and logo are not licensed with the code ([TRADEMARKS.md](../TRADEMARKS.md)).

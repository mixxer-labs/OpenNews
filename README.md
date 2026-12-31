<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg">
  <img src="docs/readme/hero-light.svg" width="100%" alt="OpenNews: news app for web and Android, no account, no ads, no tracking">
</picture>

# OpenNews

**Get finished. See every story from many sources. Track nobody.**

Open-source news app for the web (PWA) and Android: personalised on your device, no account, no ads, no tracking. [Deutsche Fassung](docs/README.de.md).

[![Release](https://img.shields.io/github/v/release/mixxer-labs/OpenNews?style=flat-square&label=release&color=30343d&logo=github&logoColor=white)](https://github.com/mixxer-labs/OpenNews/releases) [![CI](https://img.shields.io/github/actions/workflow/status/mixxer-labs/OpenNews/web-ci.yml?style=flat-square&label=CI&logo=githubactions&logoColor=white)](https://github.com/mixxer-labs/OpenNews/actions/workflows/web-ci.yml) [![Stars](https://img.shields.io/github/stars/mixxer-labs/OpenNews?style=flat-square&label=stars&color=30343d&logo=github&logoColor=white)](https://github.com/mixxer-labs/OpenNews/stargazers) [![Contributors](https://img.shields.io/github/contributors/mixxer-labs/OpenNews?style=flat-square&label=contributors&color=30343d)](https://github.com/mixxer-labs/OpenNews/graphs/contributors) [![Last commit](https://img.shields.io/github/last-commit/mixxer-labs/OpenNews?style=flat-square&label=last%20commit&color=30343d)](https://github.com/mixxer-labs/OpenNews/commits/main) [![License](https://img.shields.io/github/license/mixxer-labs/OpenNews?style=flat-square&label=license&color=30343d)](LICENSE) ![Version](https://img.shields.io/badge/version-0.8.0-blue?style=flat-square) ![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

[Web app](https://opennews-app.pages.dev) · [Website](https://opennews-789.pages.dev) · [Releases](https://github.com/mixxer-labs/OpenNews/releases) · [Screenshots](#screenshots) · [Why OpenNews](#why-opennews) · [Quick start](#quick-start-local) · [Contributing](CONTRIBUTING.md) · [Deutsch](docs/README.de.md)

</div>

<p align="center"><img src="docs/store/assets/feature-graphic.png" width="62%" alt="OpenNews feature graphic with app screens"></p>

<!-- auto:latest-changes:start -->
### Latest changes

**0.8.0** · 2026-12-29 · [Full changelog](CHANGELOG.md) · [Details in German](docs/README.de.md#letzte-änderungen)
<!-- auto:latest-changes:end -->

## Why OpenNews?

- **Finished for today:** a finite morning and evening edition (3/5/10 minutes or 5/8/15 stories) with a clear end, no endless scroll. Plus **"since you were away"** after more than 8 hours, an **audio edition** with chapters and a quiet mode.
- **One story, many sources:** duplicate clustering, perspective comparison and a story detail view (`#story-<id>`) that counts publishers instead of feeds, flags identical agency copy, shows the most factual available headline, adds paywall hints with free alternatives, sourced facts and blind spots.
- **Explainable ranking and control:** "why am I seeing this?" with sliders for recency, diversity and interests, instant "less like this", and followed stories that expire after 14 quiet days.
- **Sources, media and offline:** 196 preconfigured feeds in 6 languages (`de`, `en`, `fr`, `es`, `it`, `pt`), 29 starter packs (including all 16 German federal states), 72 HTTPS radio stations, OPML import and export, full-text search, offline copies, a share target and a notification budget (max N per day, quiet hours).
- **Privacy by design:** everything stays on the device (schema v8, JSON profile backup). Optional Wi-Fi sync between your own devices by QR code, no cloud. No cloud AI, no cloud TTS, no API keys and no AI or TTS proxies: summaries, questions and read-aloud run entirely on the device. Details: [`docs/legal/datenschutz.md`](docs/legal/datenschutz.md).

### OpenNews compared

| | OpenNews | Google News | Feedly | Inoreader | Flipboard |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Usable without an account | ✅ | ⚠️ limited | ❌ | ❌ | ❌ |
| Ads / tracking | none | ⚠️ Google services | ⚠️ free tier | ⚠️ free tier | ⚠️ |
| Your own sources via OPML | ✅ | ❌ | ✅ | ✅ | ❌ |
| A clear end to the edition | ✅ | ❌ endless feed | ❌ endless feed | ❌ endless feed | ❌ endless feed |
| Fully readable offline | ✅ | ⚠️ limited | ⚠️ paid tier only | ⚠️ paid tier only | ❌ |
| AI running on the device | ✅ | ❌ | ❌ cloud | ❌ | ❌ |
| Open source | ✅ MIT | ❌ | ❌ | ❌ | ❌ |

_Status: December 2026, deliberately simplified and reduced to the core features — vendors may change features and pricing at any time._

## Screenshots

| Today | For you | Article reader | Android widget |
| :---: | :---: | :---: | :---: |
| <img src="apps/website/public/screenshots/heute.webp" width="190" alt="Today with the lead story" /> | <img src="apps/website/public/screenshots/fuer-dich.webp" width="190" alt="For you with recommendations" /> | <img src="apps/website/public/screenshots/artikel.webp" width="190" alt="Article view in the reader" /> | <img src="apps/website/public/screenshots/widget.webp" width="190" alt="Android home screen widget" /> |

## Quick start (local)

Requires **Node.js 22+**, npm 10+ (for Android builds additionally **JDK 21** and the **Android SDK**).

```bash
git clone https://github.com/mixxer-labs/OpenNews.git
cd OpenNews
npm ci
npm run dev          # web app + Express API on http://localhost:3000
```

Checks and builds:

```bash
npm run verify                                # lint, licences, tests, build, budget, Pages and docs
npm run lint:unused                           # find unused exports
npm run reuse:check                           # REUSE licence metadata
node scripts/perf-audit.mjs --enforce --runs=3
npm run test:e2e                              # Playwright browser tests
npm --prefix apps/website run verify          # build and test the product website
```

## Architecture

Two surfaces, one local logic: the web app and Android share the same hooks, the same storage layer and the same domain logic. Only what you explicitly use leaves the device: feeds, radio, podcasts and one slim API endpoint for proxy work.

```mermaid
flowchart LR
  W["Web app (PWA)"] --> S["React shell<br/>hooks and feature folders"]
  A["Android (Capacitor)"] --> S
  S --> D["Local logic<br/>feeds, stories, ranking, reader, search"]
  D --> ST[("Local storage<br/>schema v8, JSON backup")]
  D --> KI["Local AI<br/>LiteRT-LM, built-in AI, extractive"]
  D --> API["/api/*<br/>Cloudflare Pages Functions or Express"]
  API --> Q["Sources<br/>RSS, Atom, radio, podcasts"]
  D --> SY["Optional device sync<br/>Wi-Fi and QR code, no cloud"]
```

```text
OpenNews/
├── src/
│   ├── App.tsx                 # lean shell, routing and modals
│   ├── hooks/                  # domain, sync and storage hooks
│   ├── components/             # feature folders (home, story, reader, media, discover, saved, sources, settings, onboarding, shell, ui)
│   ├── lib/                    # domain logic (ai, api, audio, feeds, i18n, platform, reader, search, storage, stories, ui)
│   ├── styles/                 # ordered CSS partials (bundled into index.css)
│   └── types/                  # type definitions (news, feed, personalization, ai)
├── functions/api/[[path]].ts   # Cloudflare Pages Functions (/api/*)
├── server.ts                   # Express backend and production server
├── native/android/             # Capacitor plugins, widget, push, Android Auto
├── apps/website/               # product website for Cloudflare Pages
├── e2e/                        # Playwright browser tests
├── scripts/                    # Pages build, budget, pool, docs and feed checks
└── docs/                       # deeper documentation and audit closeout
```

## Local AI capability matrix

| Capability | Android (Nano / local model) | Android (no model) | Desktop Chrome/Edge (built-in AI) | Firefox/Safari |
| --- | --- | --- | --- | --- |
| Summarise | on device | extractive | on device (language dependent) / extractive | extractive |
| Ask the story | on device | local (evidence sentence) | on device / local | local (evidence sentence) |
| Explain a term | on device | local | on device / local | local |
| More like this | local (TF-IDF) | local (TF-IDF) | local (TF-IDF) | local (TF-IDF) |
| Read aloud | system | system | system | system |

## Platform status (`0.8.0`)

| Area | Status | Note |
| --- | --- | --- |
| **Web app & PWA** | Active | Live on [opennews-app.pages.dev/app](https://opennews-app.pages.dev/app/), service worker and offline support |
| **Product website** | Active | Static prerender on [opennews-app.pages.dev](https://opennews-app.pages.dev/) |
| **Android app** | Release (`0.8.0`) | `versionCode=20` (`arm64-v8a`, LiteRT-LM, `24.3 MB` AAB, 16 KB compliant, verified on Honor Magic 9 Pro Max / API 37); Play track `alpha` ([OWNER.md](docs/agent/OWNER.md)) |
| **iOS / WidgetKit** | Not available | Unbuilt and untested; draft files in `native/ios/` ([ios-widget.md](docs/platform/ios-widget.md)) |

Android build (with `version.properties`, currently code `17`):

```bash
npm run android:sync
cd android && ./gradlew testDebugUnitTest assembleDebug
npm run android:release -- 17
node scripts/verify-android-artifact.mjs --file build/android-release/OpenNews-17.aab
```

## Tests and quality

- **Web unit tests:** 603 tests in 105 files (`npm test`, including coverage in CI)
- **Web component tests:** 103 tests in 31 files (`npm run test:components`, Vitest + Testing Library)
- **Android JUnit tests:** 32 tests in `OpenNewsAndroidUnitTests.java` (in CI via `android-test-apk.yml`)
- **Playwright E2E:** 58 browser tests in 14 files (`npm run test:e2e`, including WCAG 2.2 AA and the audit suite)
- **Budgets and security:** initial JS `177.1 KiB` gzip (limit `210 KiB`), AAB `24.3 MB` (16 KB compliant), Biome 0 errors/0 warnings, `npm run lint:unused`, `npm audit --omit=dev`, pinned GitHub Actions, `docs:check` and `reuse:check`

## Security & trust

- **No account, no server profile:** what you read stays on the device. Profile, history and settings live locally (schema v8); backups exist only when you ask for them, as a JSON file.
- **Encrypted vault:** for sensitive entries OpenNews uses WebCrypto in the browser and the Android Keystore on device; the security model is described in [SECURITY.md](SECURITY.md).
- **No keys, no proxies:** there is no cloud AI, no cloud TTS and no AI or TTS proxy run by the project. Summaries, questions and read-aloud run locally.
- **Oversight in the repo:** CodeQL, dependency review, Dependabot, secret scanning, `npm audit` and a weekly feed and stream health check run automatically; pinned actions and a bundle-size budget prevent silent regressions.
- **Reporting:** please report vulnerabilities privately through the route described in [SECURITY.md](SECURITY.md).

## Documentation

| Document | Topic |
| --- | --- |
| [docs/README.md](docs/README.md) | Full documentation index |
| [docs/funktionen.md](docs/funktionen.md) | Feature reference, server API, environment variables and storage keys |
| [PRODUCT.md](PRODUCT.md) | Core features (`v0.5.0`) versus optional add-on modules |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [docs/agent/BASELINE.md](docs/agent/BASELINE.md) | Measured baselines (`0.7.0` → `0.8.0`) |
| [docs/agent/TESTMATRIX.md](docs/agent/TESTMATRIX.md) | Full test matrix (web, Android, live) |
| [docs/agent/DECISIONS.md](docs/agent/DECISIONS.md) | Architecture decisions (including D-007 to D-014) |
| [docs/agent/AI_EVAL.md](docs/agent/AI_EVAL.md) | DE/EN AI evaluation (52 cases) and on-device inference |
| [docs/legal/datenschutz.md](docs/legal/datenschutz.md) | Privacy policy (version 1.1, web and Android) |
| [docs/operations/api-limits.md](docs/operations/api-limits.md) | API rate limits, error classes and Cloudflare bindings |
| [docs/features/radio-catalog.md](docs/features/radio-catalog.md) | Radio catalogue and Android Auto sync |
| [docs/platform/android-release.md](docs/platform/android-release.md) | Signing, Android Vitals and release checklist |
| [SECURITY.md](SECURITY.md) | Security model (including the WebCrypto vault) and reporting route |
| [AGENTS.md](AGENTS.md) / [CONTRIBUTING.md](CONTRIBUTING.md) | Development rules and contribution guidelines |

## FAQ

<details>
<summary><strong>Do I need an account?</strong></summary>

No. OpenNews creates no account and syncs nothing through a server. If you use several devices, you can optionally sync them over the same Wi-Fi network by QR code.
</details>

<details>
<summary><strong>Does OpenNews cost anything?</strong></summary>

No. The app is free software under MIT, with no subscription, no ads and no in-app purchases. There are no cloud costs because there is no cloud.
</details>

<details>
<summary><strong>Where do the news come from?</strong></summary>

From the feeds you choose: 196 preconfigured sources in six languages and 29 starter packs, plus OPML import from any other reader. OpenNews runs no newsroom of its own and invents no content.
</details>

<details>
<summary><strong>How does the AI work without a cloud?</strong></summary>

On Android through LiteRT-LM with a local model, in Chrome and Edge through the built-in browser AI, and everywhere else through extractive methods applied directly to the article text. The matrix above shows what runs on which platform.
</details>

<details>
<summary><strong>Why no iOS?</strong></summary>

Because there is no built or tested build for it yet. Draft files live in `native/ios/`; that is all there is for now.
</details>

<details>
<summary><strong>Can I host the web app myself?</strong></summary>

Yes. `npm run build:pages` produces a static build for Cloudflare Pages, including `_headers` with CSP, HSTS and Permissions-Policy. For the Express setup, `npm run build` plus `server.ts` is enough.
</details>

## Contributing

- **Bugs and wishes:** [issues](https://github.com/mixxer-labs/OpenNews/issues) through the bug and feature templates.
- **Code:** pull request against `main`, one commit per topic, with `Signed-off-by` (DCO). Run `npm run verify` before pushing.
- **Rules:** [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- **What runs automatically:** [docs/REPO_AUTOMATION.md](docs/REPO_AUTOMATION.md).

## Acknowledgements

OpenNews stands on free prior work: [React](https://react.dev), [Vite](https://vite.dev), [Capacitor](https://capacitorjs.com), [Cloudflare Pages](https://pages.cloudflare.com), [LiteRT-LM](https://github.com/google-ai-edge/LiteRT-LM), [Playwright](https://playwright.dev), [Vitest](https://vitest.dev) and [Biome](https://biomejs.dev). The full list with versions and licences is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [REUSE.toml](REUSE.toml).

## License

Open source, **MIT** ([LICENSE](LICENSE), [LICENSES/MIT.txt](LICENSES/MIT.txt)). Copyright (c) 2026 Manuel Blasaditsch. Up to commit `d6cd0de2ab7fe5c97678fc9a04e62d2ee5dcd839` the project was additionally available under [Apache-2.0](LICENSES/Apache-2.0.txt). Brand and logo are not licensed with the code ([TRADEMARKS.md](TRADEMARKS.md)). Third-party licences: [REUSE.toml](REUSE.toml), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [docs/licensing.md](docs/licensing.md).

---

<div align="center">

**OpenNews** · `0.8.0` · December 2026

</div>

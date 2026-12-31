# AGENTS.md

Working agreement for coding agents in this repository. Read this file first, then only the files the task needs. The changelog and the German README are German; code, the main README and this file are English.

## How work gets done here

1. **One issue, one PR.** An issue is ready when it names the goal, the scope and a **"Done when"** list — the checks that make it closable. If an issue has no "Done when", derive it from the change, write it into the PR body, and close the issue only when every item is true.
2. **Branch from `main`, never commit to it.** `git switch -c <type>/<slug> origin/main`.
3. **One signed commit.** `git commit -s -m "<type>(<scope>): <summary>"`. The DCO check requires a `Signed-off-by` line on every commit. If a review needs a follow-up, `git commit --amend --no-edit -s` and `git push --force-with-lease`; do not stack a second unsigned commit and do not add merge commits.
4. **Open the PR** with a body that answers four things: what changed, what you ran locally, what you could not run, and which "Done when" item each change satisfies.
5. **CI green, then label `automerge`.** Owner PRs with that label are squash-merged automatically once the required checks pass; the branch is deleted. Foreign PRs never get the label — review and merge stay with the owner.
6. **Report and stop.** Close the issue when the PR is merged and the "Done when" items hold. Do not open follow-up PRs for things nobody asked for; note them in the issue instead.

Signing, the Play upload to the `alpha` track and the Cloudflare Pages deploy already run in CI and need no owner action per release: `release-auto.yml` starts `play-store-release.yml` on a release commit, that workflow signs with the repository secrets and uploads to Play, `web-deploy.yml` deploys the Pages bundle, and `deploy-verify.yml` proves that opennews-app.pages.dev serves the new version. Do not reconfigure those pipelines, their secrets or their inputs.

Never do these yourself: push to `main`, change branch protection or repo settings, change signing keys, keystores, Play or Cloudflare credentials, promote a build to the Play **production** track, answer Play Console declarations, delete repositories or rewrite published history. Write such an item into the issue body and into [docs/agent/OWNER.md](docs/agent/OWNER.md) with one line on why only the owner can do it.

## Ask nothing, decide instead

Make the technical call yourself: file layout, naming, library choice within the existing stack, test approach. Only stop when an item is owner-only, or when a decision changes user-visible behaviour that the issue does not cover — then write the options and your default into the issue and continue with the default. A PR that waits for a question is a failed PR.

## Stay cheap on tokens

- Start from the [documentation index](docs/README.md), not from a directory dump.
- `rg -n "pattern" src/lib/feeds` with a narrow path; never read a whole folder.
- Read the implementation **and its test** for the one thing you change. Do not re-read files you already have.
- Cap command output (`| tail -40`), and never paste whole logs or files into an issue or PR.
- Run the focused test while iterating; run the full set once before the PR.

## Setup and first check

Use Node.js 22 and npm. Run `npm ci` once at the repo root (also needed for the docs check). `npm run dev` starts the web app and Express (`server.ts`). All commands start at the repo root.

| Change | Focused check (example) |
| --- | --- |
| Domain logic or hook | `node --import tsx --test src/lib/feeds/rssParser.test.ts` |
| React component | `npm run test:components -- src/components/__tests__/HomeView.test.tsx` |
| Product website | `npm --prefix apps/website ci`, then `npm --prefix apps/website run build && npm --prefix apps/website test` |
| Docs, README, version | `npm run docs:check`; if inputs changed, `node scripts/sync-readme.mjs` and commit the result |

Adapt the examples to the affected test. For the website, build before testing because a test reads the generated pages.

## Before the PR

- `git diff --check`; check the README on every PR (both language versions, each under 250 lines) and include the necessary doc updates. `npm run docs:check` covers links, metrics and the generated README parts.
- Web app: `npm run verify`; for performance and browsers additionally `node scripts/perf-audit.mjs --enforce` and `npm run test:e2e`. Website: `npm --prefix apps/website run verify`. For browser checks after installation, `npx playwright install chromium`.
- Android: follow the [Android guide](docs/platform/android-release.md). Release signing happens only locally with JDK 21, the Android SDK and a local keystore; never print secrets. `android/`, `dist/` and `dist-pages/` stay out of Git.
- Say in the PR what ran and what did not. A focused test does not replace a required check.

## Documentation rules

- **`README.md` is English and is the main README.** [docs/README.de.md](docs/README.de.md) is the German mirror and must stay at the same level: change both in the same PR and keep the language switch at the top of each file working.
- The version badge, the platform status heading, the `versionCode` line, the footer and the `auto:latest-changes` block are generated from `version.properties` and `CHANGELOG.md`. Never edit them by hand: run `node scripts/sync-readme.mjs` and let `npm run docs:check` confirm the result.
- The changelog is German. The English README links to it instead of pasting German prose into English text.
- Keep claims true to the code. If a feature is removed, fix both READMEs, the FAQ and the comparison table in the same PR.
- New screenshots go into `apps/website/public/screenshots/` (web) or `docs/store/assets/` (store) and must show the current UI. Never fake a screenshot, a metric or a benchmark number.

## Rules that are easy to miss

- Profiles and settings stay local; document data-flow changes in the READMEs and in [the privacy policy](docs/legal/datenschutz.md). No Node-only modules in the browser bundle.
- Initial JS: at most `210 KiB` gzip. Keep `Preferences.tsx` and language files lazy.
- Sync changes to [radioCatalog.ts](src/lib/audio/radioCatalog.ts) with `npm run radio:sync-android` (`npm run radio:sync-android -- --check`); keep the four-space indentation of `RADIO_STATIONS` in `AutoAudioCatalog.java`.
- Preserve the local RFC1918 HTTP sync and the existing `data-testid` selectors.
- No cloud AI, no cloud TTS, no API keys, no AI or TTS proxies — that is a product decision, not a temporary state.

## Writing an issue that an agent can finish

```markdown
## Goal
One sentence: what changes for the user.

## Scope
- files or areas that may change
- what explicitly stays untouched

## Done when
- [ ] behaviour X works in the web app and on Android
- [ ] `npm run verify` and `npm run docs:check` pass
- [ ] test Z covers the new path
- [ ] README.md and docs/README.de.md updated (if user-visible)

## Owner only
- anything that needs Play production, signing, Cloudflare or repo settings
```

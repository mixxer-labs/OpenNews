# OpenNews Dateibesitz (Exklusive Zuordnung pro Spur)

Jede zu ändernde Datei gehört genau einer Spur. Änderungen an Coordinator-Dateien fordern Worker über das Swarm-Board an; der Coordinator integriert sie beim PR-Merge.

## Coordinator (alleiniger Besitz)

- `package.json`, `package-lock.json`
- `version.properties`, `CHANGELOG.md`, `README.md`
- `src/App.tsx`, `server.ts`, `src/config/defaults.ts`
- `src/lib/storage/*Migrations*`, `src/lib/storage/preferences.ts`
- `src/lib/i18n/**` (immer alle 6 Sprachen: `de`, `en`, `fr`, `es`, `it`, `pt`)
- `.github/workflows/**`
- `docs/legal/datenschutz.md`
- `docs/agent/**`
- `apps/website/**`
- `THIRD_PARTY_NOTICES.md`

## Welle 1

### Spur A – Feeds & Verlässlichkeit (`feeds`)
- `src/lib/feeds/**`
- `native/android/SafeFetch.java`
- `native/android/SafeHttp.java`
- `native/android/AutoFeedFetcher.java`
- `native/android/FeedTextUtils.java`
- `scripts/check-feeds.mjs`
- `scripts/check-radio-streams.mjs`
- `scripts/lib/feedHealthCheck.mjs`
- `scripts/lib/feedHealthCheck.test.mjs`

### Spur B – Offline zuerst (`offline`)
- `src/lib/reader/**`
- `src/lib/storage/**` (ohne `*Migrations*` und `preferences.ts`)
- `src/hooks/useOfflinePack.ts`
- `src/hooks/useArticleStorage.ts`
- `native/android/NewsPushMonitorService.java`
- `native/android/WidgetRefreshService.java`

### Spur E – Oberfläche (`ui`)
- `src/components/**`
- `src/styles/**`
- `src/hooks/**` (ohne `useOfflinePack.ts`, `useArticleStorage.ts`, `usePreferences.ts`, `useAIConfig.ts`, `useAudioPlayback.ts`, `useAudioSession.ts`, `useSpeechEngine.ts`)
- `native/android/OpenNewsWidget.java`
- `native/android/WidgetFeed.java`
- `native/android/WidgetFeedService.java`
- `native/android/WidgetSettingsActivity.java`
- `native/android/WidgetImageCache.java`
- `native/android/widget/**`

## Welle 2

### Spur C – Story-Qualität (`stories`)
- `src/lib/stories/**`
- `src/lib/search/**`

### Spur D – Lokale KI, Vorlesen, Übersetzen (`local-ai`)
- `src/lib/ai/**`
- `src/lib/audio/**` (bei Änderungen an `radioCatalog.ts` führt der Coordinator oder Worker `npm run radio:sync-android` auf `native/android/AutoAudioCatalog.java` aus)
- `native/android/AutoAudioCatalog.java`
- `native/android/LocalAI.java`
- `native/android/LocalSummary.java`
- `native/android/LocalTranslation.java`
- `native/android/BriefingSpeech.java`
- `native/android/NativeAudioPlayer.java`
- `native/android/OpenNewsAutoMediaService.java`
- `src/hooks/useAIConfig.ts`
- `src/hooks/useAudioPlayback.ts`
- `src/hooks/useAudioSession.ts`
- `src/hooks/useSpeechEngine.ts`

### Spur F – Performance, Größe, Android-Qualität (`perf-android`)
- `vite.config.ts`
- `native/android/MainActivity.java`
- `native/android/build-release.sh`
- `native/android/release-version.gradle`
- `native/android/sync-icons.sh`
- `native/android/sync-manifest.mjs`
- `native/android/sync-plugins.sh`
- `scripts/**` (ohne Feed-/Radio-Skripte aus Spur A)
- `e2e/**`

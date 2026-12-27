import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import type { DailyBriefingSettings } from '../lib/audio/dailyBriefing';
import { resolveLanguage } from '../lib/i18n/i18n';
import { setHapticsEnabled } from '../lib/platform/haptics';
import {
  DEFAULT_PREFERENCES,
  resolveFeedDensity,
  resolveFullTextSourceIds,
  resolveHomeTab,
  resolveRetention,
  type AppPreferences,
  type HomeTab,
} from '../lib/storage/preferences';
import type { ThemeMode } from '../types/news';
import { useLocalStorage } from './useLocalStorage';

import {
  DEFAULT_AI_MODE,
  DEFAULT_EDITION_SIZE,
  DEFAULT_WIFI_ONLY_DOWNLOADS,
  resolveAIMode,
  resolveEditionSize,
} from '../config/defaults';
import {
  DEFAULT_CONTENT_FORMATS,
  resolveContentLanguages,
  resolvePreferredFormats,
  resolveUserRegion,
} from '../lib/i18n/regionFormat';

export function usePreferences() {
  const [storedPreferences, setPreferences] = useLocalStorage<AppPreferences>('opennews_preferences', DEFAULT_PREFERENCES);
  const preferences = useMemo<AppPreferences>(() => {
    const raw: Partial<AppPreferences> = storedPreferences && typeof storedPreferences === 'object' ? storedPreferences : {};
    const region = resolveUserRegion(raw.region);
    const preferredFormats = Array.isArray(raw.preferredFormats)
      ? resolvePreferredFormats(raw.preferredFormats)
      : [...DEFAULT_CONTENT_FORMATS];
    const fullTextDisabledSourceIds = Array.isArray(raw.fullTextDisabledSourceIds)
      ? raw.fullTextDisabledSourceIds
      : [];
    const fullTextSourceIds = resolveFullTextSourceIds(
      Array.isArray(raw.fullTextSourceIds) ? raw.fullTextSourceIds : undefined,
      fullTextDisabledSourceIds,
    );
    const legacyRaw = raw as Record<string, unknown>;
    const rawCompactMode = typeof raw.compactMode === 'boolean'
      ? raw.compactMode
      : legacyRaw.cards === 'compact' || legacyRaw.hero === false || legacyRaw.images === false;
    const feedDensity = resolveFeedDensity({ compactMode: rawCompactMode, feedDensity: raw.feedDensity });
    const compactMode = feedDensity === 'compact';
    const hideMedia = typeof raw.hideMedia === 'boolean' ? raw.hideMedia : false;
    const hidePaywalled = typeof raw.hidePaywalled === 'boolean' ? raw.hidePaywalled : false;
    const autoOfflinePreload = typeof raw.autoOfflinePreload === 'boolean' ? raw.autoOfflinePreload : false;
    const mutedSourceIds = Array.isArray(raw.mutedSourceIds)
      ? [...new Set(raw.mutedSourceIds.filter((id): id is string => typeof id === 'string' && id.length > 0))]
      : [];
    const editionSize = resolveEditionSize(raw.editionSize ?? DEFAULT_EDITION_SIZE);
    const aiMode = resolveAIMode(raw.aiMode ?? DEFAULT_AI_MODE);
    const wifiOnlyDownloads = typeof raw.wifiOnlyDownloads === 'boolean'
      ? raw.wifiOnlyDownloads
      : DEFAULT_WIFI_ONLY_DOWNLOADS;
    return {
      language: raw.language ?? DEFAULT_PREFERENCES.language,
      ...(region ? { region } : {}),
      ...(Array.isArray(raw.contentLanguages) ? { contentLanguages: raw.contentLanguages } : {}),
      preferredFormats,
      editionSize,
      aiMode,
      wifiOnlyDownloads,
      compactMode,
      feedDensity,
      hideMedia,
      hidePaywalled,
      autoOfflinePreload,
      mutedSourceIds,
      textScale: raw.textScale === 'small' || raw.textScale === 'large' ? raw.textScale : 'normal',
      motion: raw.motion === 'reduced' ? 'reduced' : 'system',
      haptics: raw.haptics !== false,
      home: resolveHomeTab(raw.home),
      retention: resolveRetention(raw.retention),
      topics: Array.isArray(raw.topics) ? raw.topics : DEFAULT_PREFERENCES.topics,
      fullTextSourceIds,
      fullTextDisabledSourceIds,
      ...(raw.rankingWeights ? { rankingWeights: raw.rankingWeights } : {}),
      ...(raw.calmMode ? { calmMode: raw.calmMode } : {}),
    };
  }, [storedPreferences]);

  const activeLanguage = useMemo(() => resolveLanguage(preferences.language), [preferences.language]);
  const effectiveContentLanguages = useMemo(
    () => resolveContentLanguages(preferences.contentLanguages, activeLanguage),
    [preferences.contentLanguages, activeLanguage],
  );
  const effectivePreferredFormats = useMemo(
    () => resolvePreferredFormats(preferences.preferredFormats),
    [preferences.preferredFormats],
  );
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = preferences.motion;
    document.documentElement.lang = activeLanguage;
    setHapticsEnabled(preferences.haptics !== false);
  }, [preferences.motion, preferences.haptics, activeLanguage]);

  const [homeCategory, setHomeCategory] = useState<HomeTab>(() => resolveHomeTab(preferences.home));
  const retention = resolveRetention(preferences.retention);
  const [onboarded, setOnboarded] = useLocalStorage('opennews_onboarded', false);
  const [autoTranslate, setAutoTranslate] = useLocalStorage('opennews_auto_translate', false);
  const [backgroundPlayback, setBackgroundPlayback] = useLocalStorage('opennews_background_playback', false);
  const [theme, setTheme] = useLocalStorage<ThemeMode>('opennews_theme', 'system');
  const [briefingSettings, setBriefingSettings] = useLocalStorage<DailyBriefingSettings>('opennews_daily_briefing', {
    enabled: false,
    time: '07:30',
  });

  const enableFullTextSource = useCallback((sourceId: string) => {
    if (!sourceId) return;
    setPreferences(prev => {
      const current = resolveFullTextSourceIds(prev.fullTextSourceIds, prev.fullTextDisabledSourceIds);
      const disabled = (prev.fullTextDisabledSourceIds ?? []).filter(id => id !== sourceId);
      const nextEnabled = current.includes(sourceId) ? current : [...current, sourceId];
      return {
        ...prev,
        fullTextSourceIds: nextEnabled,
        fullTextDisabledSourceIds: disabled,
      };
    });
  }, [setPreferences]);

  const disableFullTextSource = useCallback((sourceId: string) => {
    if (!sourceId) return;
    setPreferences(prev => {
      const disabled = prev.fullTextDisabledSourceIds ?? [];
      const nextDisabled = disabled.includes(sourceId) ? disabled : [...disabled, sourceId];
      const nextEnabled = resolveFullTextSourceIds(prev.fullTextSourceIds, nextDisabled).filter(id => id !== sourceId);
      return {
        ...prev,
        fullTextSourceIds: nextEnabled,
        fullTextDisabledSourceIds: nextDisabled,
      };
    });
  }, [setPreferences]);

  return {
    preferences,
    setPreferences,
    activeLanguage,
    effectiveContentLanguages,
    effectivePreferredFormats,
    homeCategory,
    setHomeCategory,
    retention,
    onboarded,
    setOnboarded,
    autoTranslate,
    setAutoTranslate,
    backgroundPlayback,
    setBackgroundPlayback,
    theme,
    setTheme,
    briefingSettings,
    setBriefingSettings,
    enableFullTextSource,
    disableFullTextSource,
  };
}

import type { LanguageSetting } from '../i18n/i18n';
import type { AIMode, AppLanguage, NewsCategory } from '../../types/news';
import { DEFAULT_FREE_FULL_TEXT_SOURCE_IDS } from '../api/publisherPolicy';
import { DEFAULT_CONTENT_FORMATS, type ContentFormat, type UserRegion } from '../i18n/regionFormat';

import {
  CANONICAL_ARTICLE_CATEGORIES,
  CANONICAL_HOME_TABS,
  resolveHomeTab,
  type CanonicalHomeTab,
} from './idMigrations';

export { resolveHomeTab };

export const TOPICS = [...CANONICAL_ARTICLE_CATEGORIES] as const satisfies readonly NewsCategory[];

export const HOME_TABS = [...CANONICAL_HOME_TABS] as const;
export type HomeTab = CanonicalHomeTab;
export type TextScale = 'small' | 'normal' | 'large';
export const FEED_DENSITIES = ['compact', 'comfortable', 'magazine'] as const;
export type FeedDensity = typeof FEED_DENSITIES[number];

export function resolveFeedDensity(
  prefs: Pick<AppPreferences, 'compactMode' | 'feedDensity'>,
): FeedDensity {
  if (prefs.feedDensity && (FEED_DENSITIES as readonly string[]).includes(prefs.feedDensity)) {
    return prefs.feedDensity;
  }
  return prefs.compactMode ? 'compact' : 'comfortable';
}

export const RETENTION_KEYS = ['2', '4', '7', '14', '30', '90'] as const;
export type Retention = typeof RETENTION_KEYS[number];

export interface RankingWeights {
  recency: number;
  diversity: number;
  interests: number;
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  recency: 50,
  diversity: 50,
  interests: 50,
};

export interface CalmModePreferences {
  enabled: boolean;
  stressKeywords: string[];
  dampenedTopics: NewsCategory[];
}

export function resolveRetention(value: unknown): Retention {
  return typeof value === 'string' && (RETENTION_KEYS as readonly string[]).includes(value)
    ? value as Retention
    : DEFAULT_PREFERENCES.retention;
}

export const EDITION_SIZE_KEYS = ['short', 'normal', 'detailed'] as const;
export type EditionSize = typeof EDITION_SIZE_KEYS[number];

export interface AppPreferences {
  language: LanguageSetting;
  region?: UserRegion;
  contentLanguages?: AppLanguage[];
  preferredFormats?: ContentFormat[];
  editionSize?: EditionSize;
  aiMode?: AIMode;
  wifiOnlyDownloads?: boolean;
  compactMode: boolean;
  feedDensity?: FeedDensity;
  hideMedia?: boolean;
  hidePaywalled?: boolean;
  autoOfflinePreload?: boolean;
  mutedSourceIds?: string[];
  textScale: TextScale;
  motion: 'system' | 'reduced';
  haptics?: boolean;
  home: HomeTab;
  retention: Retention;
  topics: NewsCategory[];
  fullTextSourceIds?: string[];
  fullTextDisabledSourceIds?: string[];
  rankingWeights?: RankingWeights;
  calmMode?: CalmModePreferences;
}

export function resolveFullTextSourceIds(
  storedEnabled?: readonly string[],
  storedDisabled?: readonly string[],
): string[] {
  const disabled = new Set(storedDisabled ?? []);
  const merged = new Set<string>(storedEnabled ?? []);
  for (const id of DEFAULT_FREE_FULL_TEXT_SOURCE_IDS) {
    if (!disabled.has(id)) merged.add(id);
  }
  return [...merged];
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  language: 'system',
  preferredFormats: [...DEFAULT_CONTENT_FORMATS],
  compactMode: false,
  feedDensity: 'comfortable',
  hideMedia: false,
  hidePaywalled: false,
  autoOfflinePreload: false,
  wifiOnlyDownloads: true,
  mutedSourceIds: [],
  textScale: 'normal',
  motion: 'system',
  haptics: true,
  home: 'today',
  retention: '14',
  topics: [],
  fullTextSourceIds: [...DEFAULT_FREE_FULL_TEXT_SOURCE_IDS],
  fullTextDisabledSourceIds: [],
};

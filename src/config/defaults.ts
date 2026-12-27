import type { AIMode, AppLanguage, NewsCategory, ThemeMode } from '../types/news';
import {
  DEFAULT_CONTENT_FORMATS,
  detectUserRegionAndLanguages,
  REGION_AUDIO_SEEDS,
  REGION_TEXT_SEEDS,
  REGION_VIDEO_SEEDS,
  type ContentFormat,
  type UserRegion,
} from '../lib/i18n/regionFormat';
import type { EditionSize } from '../lib/storage/preferences';

/**
 * Single source of truth for OpenNews v0.6 zero-config defaults.
 * No location permission, no story-pool dependency, and no automatic cloud AI.
 */

export const EDITION_SIZES: Readonly<Record<EditionSize, { storyCount: number; minutes: 3 | 5 | 10 }>> = {
  short: { storyCount: 5, minutes: 3 },
  normal: { storyCount: 10, minutes: 5 },
  detailed: { storyCount: 20, minutes: 10 },
};

export const DEFAULT_EDITION_SIZE: EditionSize = 'normal';

/** Automatic (private): on-device AI when available, otherwise extractive. Cloud is strictly opt-in. */
export const DEFAULT_AI_MODE: AIMode = 'auto-private';

/** Wi-Fi-only downloads for optional on-device models and offline image preload. */
export const DEFAULT_WIFI_ONLY_DOWNLOADS = true;

export const DEFAULT_THEME_MODE: ThemeMode = 'system';
export const DEFAULT_TEXT_SCALE = 'normal' as const;
export const DEFAULT_MOTION_MODE = 'system' as const;

/** Balanced default topics (politics, economy, science, technology, europe, sport). */
export const DEFAULT_START_TOPICS: readonly NewsCategory[] = [
  'politics',
  'economy',
  'science',
  'technology',
  'europe',
  'sport',
];

export interface BalancedRegionMix {
  readonly publicBroadcaster: readonly string[];
  readonly national: readonly string[];
  readonly regional: readonly string[];
  readonly international: readonly string[];
}

/** Curated balanced starter mix per DACH/international region. */
export const BALANCED_TEXT_MIX: Readonly<Partial<Record<UserRegion, BalancedRegionMix>>> = {
  DE: {
    publicBroadcaster: ['tagesschau', 'zdfheute', 'deutschlandfunk'],
    national: ['spiegel', 'zeit'],
    regional: ['heise'],
    international: ['bbc', 'euronews-en'],
  },
  AT: {
    publicBroadcaster: ['orf'],
    national: ['standard'],
    regional: ['tagesschau', 'zdfheute'],
    international: ['heise'],
  },
  CH: {
    publicBroadcaster: ['srf'],
    national: ['nzz'],
    regional: ['tagesschau'],
    international: ['heise'],
  },
};

export interface FirstStartDefaults {
  language: AppLanguage;
  region: UserRegion;
  contentLanguages: AppLanguage[];
  preferredFormats: ContentFormat[];
  topics: NewsCategory[];
  editionSize: EditionSize;
  editionStoryCount: number;
  aiMode: AIMode;
  wifiOnlyDownloads: boolean;
  theme: ThemeMode;
  textScale: 'normal';
  motion: 'system';
  starterSourceIds: string[];
  requiresGeolocation: false;
  requiresStoryPool: false;
  requiresPush: false;
}

/**
 * Resolves zero-config first-start defaults from browser/device locale tags and IANA timezone.
 * Pure and deterministic when arguments are passed.
 */
export function detectLocaleDefaults(
  browserLanguages?: readonly string[],
  timeZone?: string,
): FirstStartDefaults {
  const detected = detectUserRegionAndLanguages(browserLanguages, timeZone);
  const balanced = BALANCED_TEXT_MIX[detected.region];
  const baseTextIds = balanced
    ? [
        ...balanced.publicBroadcaster,
        ...balanced.national,
        ...balanced.regional,
        ...balanced.international,
      ]
    : [...(REGION_TEXT_SEEDS[detected.region] ?? REGION_TEXT_SEEDS.INT)];

  const starterSourceIds = [
    ...new Set([
      ...baseTextIds,
      ...(REGION_AUDIO_SEEDS[detected.region] ?? []).slice(0, 1),
      ...(REGION_VIDEO_SEEDS[detected.region] ?? []).slice(0, 1),
    ]),
  ];

  return {
    language: detected.primaryLanguage,
    region: detected.region,
    contentLanguages: detected.contentLanguages,
    preferredFormats: [...DEFAULT_CONTENT_FORMATS],
    topics: [...DEFAULT_START_TOPICS],
    editionSize: DEFAULT_EDITION_SIZE,
    editionStoryCount: EDITION_SIZES[DEFAULT_EDITION_SIZE].storyCount,
    aiMode: DEFAULT_AI_MODE,
    wifiOnlyDownloads: DEFAULT_WIFI_ONLY_DOWNLOADS,
    theme: DEFAULT_THEME_MODE,
    textScale: DEFAULT_TEXT_SCALE,
    motion: DEFAULT_MOTION_MODE,
    starterSourceIds,
    requiresGeolocation: false,
    requiresStoryPool: false,
    requiresPush: false,
  };
}

export function resolveEditionSize(value: unknown): EditionSize {
  return value === 'short' || value === 'normal' || value === 'detailed'
    ? value
    : DEFAULT_EDITION_SIZE;
}

export function resolveAIMode(value: unknown): AIMode {
  return value === 'auto-private' || value === 'best-quality' || value === 'off'
    ? value
    : DEFAULT_AI_MODE;
}

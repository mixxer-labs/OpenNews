import type { AIProviderConfig, TTSProviderConfig } from '../../types/news';

interface LegacyFormatPreferences {
  rssAtom: boolean;
  jsonFeed: boolean;
  openData: boolean;
  podcasts: boolean;
}
import { migrateAIConfig } from '../ai/aiConfig';
import { resolveHomeTab, resolveRetention } from './preferences';
import {
  migrateCategoryList,
  migrateCategoryWeightMap,
  resolveArticleCategoryId,
} from './idMigrations';
import { DEFAULT_CONTENT_FORMATS, resolvePreferredFormats } from '../i18n/regionFormat';
import { migrateTTSConfig } from '../audio/ttsConfig';
import { STORAGE_SCHEMA_KEY, STORAGE_SCHEMA_VERSION } from './storage';

const DEAD_PREFERENCE_KEYS = [
  'accent',
  'glass',
  'corners',
  'cards',
  'edition',
  'sourcePresetApplied',
  'hero',
  'images',
] as const;

const OBSOLETE_STORAGE_KEYS = [
  'opennews_formats',
  'opennews_feature_flags',
  'opennews_reader_theme',
  'opennews_font_size',
] as const;

function getLocal(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function getSession(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/**
 * Runs idempotent, versioned storage migrations once per schema bump.
 */
export function runStorageMigrations(
  local: Storage | null = getLocal(),
  session: Storage | null = getSession(),
  options: { isNative?: boolean } = {},
): number {
  if (!local) return STORAGE_SCHEMA_VERSION;
  let currentVersion = 0;
  try {
    const raw = local.getItem(STORAGE_SCHEMA_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) currentVersion = parsed;
    }
  } catch {
    return STORAGE_SCHEMA_VERSION;
  }

  if (currentVersion >= STORAGE_SCHEMA_VERSION) {
    return currentVersion;
  }

  // Migration v1: normalize deprecated AI & TTS model aliases to current provider defaults
  if (currentVersion < 1) {
    try {
      const rawAi = local.getItem('opennews_ai_config');
      if (rawAi) {
        const parsed = JSON.parse(rawAi) as AIProviderConfig;
        const migrated = migrateAIConfig(parsed);
        local.setItem('opennews_ai_config', JSON.stringify(migrated));
      }
      const rawTts = local.getItem('opennews_tts_config');
      if (rawTts) {
        const parsedTts = JSON.parse(rawTts) as TTSProviderConfig;
        const migratedTts = migrateTTSConfig(parsedTts);
        local.setItem('opennews_tts_config', JSON.stringify(migratedTts));
      }
      local.setItem('opennews_ai_aliases_migrated', 'true');
    } catch {
      // Keep user data untouched if malformed
    }
  }

  // Migration v2: move plaintext web API keys from localStorage into sessionStorage unless persisted opt-in
  if (currentVersion < 2 && !options.isNative) {
    const persistOptIn = local.getItem('opennews_persist_web_keys') === 'true';
    for (const [configKey, secretName] of [
      ['opennews_ai_config', 'ai_api_key'],
      ['opennews_tts_config', 'tts_api_key'],
    ] as const) {
      try {
        const raw = local.getItem(configKey);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const apiKey = typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '';
        if (!apiKey) continue;
        session?.setItem(`opennews_web_secret_${secretName}`, apiKey);
        if (persistOptIn) {
          local.setItem(`opennews_web_secret_${secretName}`, apiKey);
        } else {
          local.setItem(configKey, JSON.stringify({ ...parsed, apiKey: '' }));
        }
      } catch {
        // Ignore malformed legacy config
      }
    }
  }

  // Migration v3: normalize legacy preferences without changing storage keys or losing settings
  if (currentVersion < 3) {
    try {
      const rawPrefs = local.getItem('opennews_preferences');
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, unknown> = { ...parsed };
          if ('home' in next) {
            next.home = resolveHomeTab(next.home);
          }
          if ('retention' in next) {
            next.retention = resolveRetention(next.retention);
          }
          if (!Array.isArray(next.preferredFormats) || next.preferredFormats.length === 0) {
            let derived = [...DEFAULT_CONTENT_FORMATS];
            try {
              const rawFormats = local.getItem('opennews_formats');
              if (rawFormats) {
                const fp = JSON.parse(rawFormats) as Partial<LegacyFormatPreferences>;
                if (fp && fp.podcasts === false) {
                  derived = derived.filter(fmt => fmt !== 'audio');
                }
              }
            } catch {
              // Ignore malformed format prefs
            }
            next.preferredFormats = derived;
          } else {
            next.preferredFormats = resolvePreferredFormats(next.preferredFormats);
          }
          local.setItem('opennews_preferences', JSON.stringify(next));
        }
      }
    } catch {
      // Keep user preferences untouched if malformed
    }
  }

  // Migration v4: unify typography/theme, derive compactMode, and strip dead settings & obsolete keys
  if (currentVersion < 4) {
    try {
      let legacyFontSize: string | null = null;
      try {
        const rawFontSize = local.getItem('opennews_font_size');
        if (rawFontSize) {
          const parsedFont = JSON.parse(rawFontSize);
          if (typeof parsedFont === 'string') legacyFontSize = parsedFont;
        }
      } catch {
        // Ignore malformed legacy font size
      }

      try {
        const rawReaderTheme = local.getItem('opennews_reader_theme');
        const parsedReaderTheme = rawReaderTheme ? JSON.parse(rawReaderTheme) : null;
        const rawAppTheme = local.getItem('opennews_theme');
        const parsedAppTheme = rawAppTheme ? JSON.parse(rawAppTheme) : null;
        if (parsedReaderTheme === 'night' && (!parsedAppTheme || parsedAppTheme === 'system')) {
          local.setItem('opennews_theme', JSON.stringify('dark'));
        }
      } catch {
        // Ignore malformed legacy theme
      }

      const rawPrefs = local.getItem('opennews_preferences');
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, unknown> = { ...parsed };
          if (typeof next.compactMode !== 'boolean') {
            next.compactMode =
              parsed.cards === 'compact'
              || parsed.hero === false
              || parsed.images === false;
          }
          if (typeof next.hideMedia !== 'boolean') {
            next.hideMedia = false;
          }
          if (
            (legacyFontSize === 'large' || legacyFontSize === 'xlarge')
            && (!next.textScale || next.textScale === 'normal')
          ) {
            next.textScale = 'large';
          } else if (legacyFontSize === 'small' && !next.textScale) {
            next.textScale = 'small';
          }
          for (const deadKey of DEAD_PREFERENCE_KEYS) {
            delete next[deadKey];
          }
          local.setItem('opennews_preferences', JSON.stringify(next));
        }
      }

      for (const obsoleteKey of OBSOLETE_STORAGE_KEYS) {
        try {
          local.removeItem(obsoleteKey);
        } catch {
          // Ignore removal failure
        }
      }
    } catch {
      // Keep user preferences untouched if malformed
    }
  }

  // Migration v5: upgrade old default 4-day retention to 14 days so users don't lose articles after a few days away
  if (currentVersion < 5) {
    try {
      const rawPrefs = local.getItem('opennews_preferences');
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.retention === '4') {
          local.setItem('opennews_preferences', JSON.stringify({ ...parsed, retention: '14' }));
        }
      }
    } catch {
      // Keep user preferences untouched if malformed
    }
  }

  // Migration v6: replace localized German tab/category strings with canonical internal IDs
  if (currentVersion < 6) {
    try {
      const rawPrefs = local.getItem('opennews_preferences');
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, unknown> = { ...parsed };
          if ('home' in next) next.home = resolveHomeTab(next.home);
          if (Array.isArray(next.topics)) next.topics = migrateCategoryList(next.topics);
          local.setItem('opennews_preferences', JSON.stringify(next));
        }
      }
    } catch {
      // Keep user preferences untouched if malformed
    }

    try {
      const rawProfile = local.getItem('opennews_profile');
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, unknown> = { ...parsed };
          if (parsed.topicWeights && typeof parsed.topicWeights === 'object' && !Array.isArray(parsed.topicWeights)) {
            next.topicWeights = migrateCategoryWeightMap(parsed.topicWeights as Record<string, number>, 'max');
          }
          if (
            parsed.readingSecondsByTopic
            && typeof parsed.readingSecondsByTopic === 'object'
            && !Array.isArray(parsed.readingSecondsByTopic)
          ) {
            next.readingSecondsByTopic = migrateCategoryWeightMap(
              parsed.readingSecondsByTopic as Record<string, number>,
              'sum',
            );
          }
          local.setItem('opennews_profile', JSON.stringify(next));
        }
      }
    } catch {
      // Keep user profile untouched if malformed
    }

    try {
      const rawNotifs = local.getItem('opennews_notifications');
      if (rawNotifs) {
        const parsed = JSON.parse(rawNotifs) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray(parsed.topics)) {
          local.setItem(
            'opennews_notifications',
            JSON.stringify({ ...parsed, topics: migrateCategoryList(parsed.topics) }),
          );
        }
      }
    } catch {
      // Keep notification settings untouched if malformed
    }

    try {
      const rawSmartFeeds = local.getItem('opennews_smart_feeds');
      if (rawSmartFeeds) {
        const parsed = JSON.parse(rawSmartFeeds);
        if (Array.isArray(parsed)) {
          const next = parsed.map(feed => {
            if (!feed || typeof feed !== 'object' || Array.isArray(feed)) return feed;
            const entry = feed as Record<string, unknown>;
            return {
              ...entry,
              ...(Array.isArray(entry.categories) ? { categories: migrateCategoryList(entry.categories) } : {}),
            };
          });
          local.setItem('opennews_smart_feeds', JSON.stringify(next));
        }
      }
    } catch {
      // Keep smart feeds untouched if malformed
    }

    try {
      const rawSources = local.getItem('opennews_sources');
      if (rawSources) {
        const parsed = JSON.parse(rawSources);
        if (Array.isArray(parsed)) {
          const next = parsed.map(source => {
            if (!source || typeof source !== 'object' || Array.isArray(source)) return source;
            const entry = source as Record<string, unknown>;
            return 'category' in entry
              ? { ...entry, category: resolveArticleCategoryId(entry.category) }
              : entry;
          });
          local.setItem('opennews_sources', JSON.stringify(next));
        }
      }
    } catch {
      // Keep sources untouched if malformed
    }

    for (const articleListKey of ['opennews_read_articles', 'opennews_cached_articles'] as const) {
      try {
        const rawList = local.getItem(articleListKey);
        if (!rawList) continue;
        const parsed = JSON.parse(rawList);
        if (!Array.isArray(parsed)) continue;
        const next = parsed.map(article => {
          if (!article || typeof article !== 'object' || Array.isArray(article)) return article;
          const entry = article as Record<string, unknown>;
          return 'category' in entry
            ? { ...entry, category: resolveArticleCategoryId(entry.category) }
            : entry;
        });
        local.setItem(articleListKey, JSON.stringify(next));
      } catch {
        // Keep articles untouched if malformed
      }
    }

    try {
      const rawSaved = local.getItem('opennews_saved_articles');
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const next: Record<string, unknown> = {};
          for (const [id, article] of Object.entries(parsed)) {
            if (article && typeof article === 'object' && !Array.isArray(article) && 'category' in article) {
              const entry = article as Record<string, unknown>;
              next[id] = { ...entry, category: resolveArticleCategoryId(entry.category) };
            } else {
              next[id] = article;
            }
          }
          local.setItem('opennews_saved_articles', JSON.stringify(next));
        }
      }
    } catch {
      // Keep saved articles untouched if malformed
    }
  }

  // Migration v7: remove all plaintext web API keys from localStorage (sessionStorage or encrypted vault only)
  if (currentVersion < 7 && !options.isNative) {
    for (const [configKey, secretName] of [
      ['opennews_ai_config', 'ai_api_key'],
      ['opennews_tts_config', 'tts_api_key'],
    ] as const) {
      const storageKey = `opennews_web_secret_${secretName}`;
      try {
        const plainSecret = local.getItem(storageKey)?.trim();
        if (plainSecret) {
          if (!session?.getItem(storageKey)?.trim()) {
            session?.setItem(storageKey, plainSecret);
          }
          local.removeItem(storageKey);
        }
      } catch {
        // Ignore storage restrictions
      }
      try {
        const raw = local.getItem(configKey);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const apiKey = typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '';
        if (!apiKey) continue;
        if (!session?.getItem(storageKey)?.trim()) {
          session?.setItem(storageKey, apiKey);
        }
        local.setItem(configKey, JSON.stringify({ ...parsed, apiKey: '' }));
      } catch {
        // Ignore malformed legacy config
      }
    }
    try {
      local.removeItem('opennews_persist_web_keys');
    } catch {
      // Ignore storage restrictions
    }
  }

  // Migration v8: remove retired BYOK cloud AI/TTS keys, custom endpoints, and cloud consents (0.8.0 is local-only)
  if (currentVersion < 8) {
    try {
      const rawAi = local.getItem('opennews_ai_config');
      if (rawAi) {
        const parsed = JSON.parse(rawAi) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          local.setItem('opennews_ai_config', JSON.stringify(migrateAIConfig(parsed)));
        }
      }
    } catch {
      // Keep user data untouched if malformed
    }
    try {
      const rawTts = local.getItem('opennews_tts_config');
      if (rawTts) {
        const parsedTts = JSON.parse(rawTts) as Partial<TTSProviderConfig>;
        if (parsedTts && typeof parsedTts === 'object' && !Array.isArray(parsedTts)) {
          local.setItem('opennews_tts_config', JSON.stringify(migrateTTSConfig(parsedTts)));
        }
      }
    } catch {
      // Keep user data untouched if malformed
    }
    for (const secretKey of [
      'opennews_web_secret_ai_api_key',
      'opennews_web_secret_tts_api_key',
      'opennews_web_secret_vault_v1',
      'opennews_persist_web_keys',
      'opennews_ai_consent_v1',
    ] as const) {
      try {
        local.removeItem(secretKey);
      } catch {
        // Ignore storage restrictions
      }
      try {
        session?.removeItem(secretKey);
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  try {
    local.setItem(STORAGE_SCHEMA_KEY, String(STORAGE_SCHEMA_VERSION));
  } catch {
    // Ignore storage write restriction
  }
  return STORAGE_SCHEMA_VERSION;
}

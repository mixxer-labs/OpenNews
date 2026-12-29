import { LEGACY_CATEGORY_MAP, migrateCategoryWeightMap, resolveArticleCategoryId } from './idMigrations';
import { sanitizeFollowedStories } from '../stories/followedStories';
import { sanitizeSmartFeeds } from '../search/smartFeeds';
import { sanitizeBookmarkCollections } from './bookmarkCollections';
import {
  isSafeKey,
  sanitizeAiSettings,
  sanitizeAndroidAuto,
  sanitizeAudioPositions,
  sanitizeBookmark,
  sanitizeBriefing,
  sanitizeHighlights,
  sanitizeMutedKeywords,
  sanitizeNotifications,
  sanitizeNumberMap,
  sanitizePreferences,
  sanitizeReaderSettings,
  sanitizeReadingProgress,
  sanitizeTtsSettings,
  type AiBackupSettings,
  type TtsBackupSettings,
} from './stateSanitizers';
import type { AppLanguage, FeedFormat, NewsArticle, NewsSource } from '../../types/news';
import {
  SYNC_DOCUMENT_KIND,
  SYNC_DOCUMENT_VERSION,
  SYNC_MAX_DOCUMENT_BYTES,
  SYNC_MAX_LIKED_ARTICLES,
  SYNC_MAX_QUEUE_ARTICLES,
  SYNC_MAX_READ_ARTICLES,
  type SyncDocument,
  type SyncEntry,
  type SyncSection,
  type SyncSetEntry,
  type SyncStamp,
  type SyncWeightEntries,
  type SyncWeightMapKey,
} from './syncTypes';

export const WEIGHT_MAP_KEYS: readonly SyncWeightMapKey[] = [
  'topicWeights',
  'sourceWeights',
  'keywordWeights',
  'formatWeights',
  'regionWeights',
];

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function publishedTime(article: NewsArticle | null): number {
  if (!article) return 0;
  const t = Date.parse(article.publishedAt);
  return Number.isFinite(t) ? t : 0;
}

export function boundArticleEntryMap(
  entries: Record<string, SyncEntry<NewsArticle>>,
  maxItems: number,
): Record<string, SyncEntry<NewsArticle>> {
  const alive: Array<[string, SyncEntry<NewsArticle>]> = [];
  const dead: Array<[string, SyncEntry<NewsArticle>]> = [];
  for (const [id, entry] of Object.entries(entries)) {
    if (!isSafeKey(id)) continue;
    if (entry.value === null) dead.push([id, entry]);
    else alive.push([id, entry]);
  }
  const byNewest = (a: [string, SyncEntry<NewsArticle>], b: [string, SyncEntry<NewsArticle>]): number => {
    const aTime = a[1].value === null ? (a[1].deletedAt ?? a[1].updatedAt) : a[1].updatedAt;
    const bTime = b[1].value === null ? (b[1].deletedAt ?? b[1].updatedAt) : b[1].updatedAt;
    if (bTime !== aTime) return bTime - aTime;
    const dp = publishedTime(b[1].value) - publishedTime(a[1].value);
    if (dp !== 0) return dp;
    if (b[1].deviceId !== a[1].deviceId) return b[1].deviceId > a[1].deviceId ? 1 : -1;
    return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  };
  const out: Record<string, SyncEntry<NewsArticle>> = {};
  for (const [id, entry] of (alive.length > maxItems ? alive.sort(byNewest).slice(0, maxItems) : alive)) {
    out[id] = entry;
  }
  for (const [id, entry] of (dead.length > maxItems ? dead.sort(byNewest).slice(0, maxItems) : dead)) {
    out[id] = entry;
  }
  return out;
}

const VALID_SOURCE_FORMATS = new Set<FeedFormat>(['rss', 'atom', 'json', 'opendata', 'podcast']);
const VALID_LANGUAGES = new Set<AppLanguage>(['de', 'en', 'fr', 'es', 'it', 'pt']);

export function sanitizeSyncSource(raw: unknown): NewsSource | null {
  if (!isObject(raw)) return null;
  if (typeof raw.url !== 'string' || typeof raw.name !== 'string' || !raw.name) return null;
  let url: URL;
  try { url = new URL(raw.url); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 200) : `sync:${raw.url}`,
    name: raw.name.slice(0, 100),
    url: raw.url,
    format: typeof raw.format === 'string' && VALID_SOURCE_FORMATS.has(raw.format as FeedFormat) ? (raw.format as FeedFormat) : 'rss',
    category: resolveArticleCategoryId(raw.category, 'society'),
    description: typeof raw.description === 'string' ? raw.description.slice(0, 400) : '',
    language: typeof raw.language === 'string' && VALID_LANGUAGES.has(raw.language as AppLanguage) ? (raw.language as AppLanguage) : 'de',
    ...(typeof raw.region === 'string' && raw.region ? { region: raw.region.slice(0, 8) } : {}),
    subscribed: raw.subscribed === true,
    ...(raw.isCustom === true && { isCustom: true }),
    accentColor: typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.accentColor) ? raw.accentColor : '#52525B',
    shortCode: typeof raw.shortCode === 'string' && raw.shortCode ? raw.shortCode.slice(0, 6) : raw.name.slice(0, 3).toUpperCase(),
    ...(Array.isArray(raw.tags) ? { tags: raw.tags.filter((t): t is string => typeof t === 'string').slice(0, 15) } : {}),
  };
}

function sanitizedStamp(raw: unknown): SyncStamp | null {
  if (!isObject(raw) || typeof raw.updatedAt !== 'number' || !Number.isFinite(raw.updatedAt)) return null;
  return { updatedAt: raw.updatedAt, deviceId: typeof raw.deviceId === 'string' ? raw.deviceId.slice(0, 100) : 'unknown' };
}

function sanitizedEntryMap<T>(
  raw: unknown,
  sanitize: (v: unknown) => T | null,
  maxEntries = 3000,
): Record<string, SyncEntry<T>> {
  if (!isObject(raw)) return {};
  const out: Record<string, SyncEntry<T>> = {};
  for (const [id, item] of Object.entries(raw).slice(0, maxEntries)) {
    if (!isSafeKey(id)) continue;
    const stamp = sanitizedStamp(item);
    if (!stamp || !isObject(item)) continue;
    const deletedAt = typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt) ? item.deletedAt : undefined;
    if (item.value === null || deletedAt !== undefined) {
      out[id] = { ...stamp, value: null, ...(deletedAt !== undefined && { deletedAt }) };
      continue;
    }
    const value = sanitize(item.value);
    if (value) out[id] = { ...stamp, value };
  }
  return out;
}

function sanitizedSetMap(raw: unknown): Record<string, SyncSetEntry> {
  if (!isObject(raw)) return {};
  const out: Record<string, SyncSetEntry> = {};
  for (const [id, item] of Object.entries(raw).slice(0, 5000)) {
    if (!isSafeKey(id)) continue;
    const stamp = sanitizedStamp(item);
    if (!stamp || !isObject(item)) continue;
    out[id] = {
      ...stamp,
      ...(typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt) ? { deletedAt: item.deletedAt } : {}),
    };
  }
  return out;
}

function sanitizedWeightEntries(raw: unknown): SyncWeightEntries | undefined {
  if (!isObject(raw)) return undefined;
  const out: SyncWeightEntries = {};
  let hasAny = false;
  for (const key of WEIGHT_MAP_KEYS) {
    const rawMap = raw[key];
    if (!isObject(rawMap)) continue;
    const map: Record<string, SyncEntry<number>> = {};
    for (const [rawId, item] of Object.entries(rawMap).slice(0, 2000)) {
      if (!isSafeKey(rawId) || rawId.length > 200) continue;
      const id = key === 'topicWeights' ? (LEGACY_CATEGORY_MAP[rawId] ?? rawId) : rawId;
      const stamp = sanitizedStamp(item);
      if (!stamp || !isObject(item)) continue;
      const deletedAt = typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt) ? item.deletedAt : undefined;
      if (item.value === null || deletedAt !== undefined) {
        if (!map[id] || stamp.updatedAt >= map[id].updatedAt) {
          map[id] = { ...stamp, value: null, ...(deletedAt !== undefined && { deletedAt }) };
        }
        continue;
      }
      if (typeof item.value === 'number' && Number.isFinite(item.value)) {
        if (!map[id] || stamp.updatedAt >= map[id].updatedAt) {
          map[id] = { ...stamp, value: item.value };
        }
      }
    }
    out[key] = map;
    hasAny = true;
  }
  return hasAny ? out : undefined;
}

function sanitizedSection<T>(raw: unknown, sanitize: (v: unknown) => T | undefined): SyncSection<T> | undefined {
  if (!isObject(raw)) return undefined;
  const stamp = sanitizedStamp(raw);
  if (!stamp) return undefined;
  const value = sanitize(raw.value);
  return value === undefined ? undefined : { ...stamp, value };
}

/** Prüft ein fremdes SyncDocument streng. Ungültig → null (nichts wird angewendet). */
export function parseSyncDocument(text: string): SyncDocument | null {
  if (text.length > SYNC_MAX_DOCUMENT_BYTES) return null;
  let data: unknown;
  try { data = JSON.parse(text); } catch { return null; }
  return sanitizeSyncDocument(data);
}

export function sanitizeSyncDocument(data: unknown): SyncDocument | null {
  if (!isObject(data) || data.kind !== SYNC_DOCUMENT_KIND || data.version !== SYNC_DOCUMENT_VERSION) return null;
  if (!isObject(data.sections) || !isObject(data.sources) || !isObject(data.bookmarks) || !isObject(data.weights)) return null;
  const sanitizeBookmarkEntry = (v: unknown): NewsArticle | null => {
    try { return sanitizeBookmark(v); } catch { return null; }
  };
  const weights = data.weights as Record<string, unknown>;
  const weightEntries = sanitizedWeightEntries(weights.weightEntries);
  const weightsResetAt = typeof weights.weightsResetAt === 'number' && Number.isFinite(weights.weightsResetAt)
    ? weights.weightsResetAt
    : undefined;
  const weightsResetDeviceId = weightsResetAt !== undefined && typeof weights.weightsResetDeviceId === 'string'
    ? weights.weightsResetDeviceId.slice(0, 100)
    : undefined;
  const sanitizeSnapshotMap = (raw: unknown, maxItems: number): Record<string, SyncEntry<NewsArticle>> | undefined =>
    isObject(raw) ? boundArticleEntryMap(sanitizedEntryMap(raw, sanitizeBookmarkEntry, maxItems * 2), maxItems) : undefined;
  const likedArticles = sanitizeSnapshotMap(data.likedArticles, SYNC_MAX_LIKED_ARTICLES);
  const queueArticles = sanitizeSnapshotMap(data.queueArticles, SYNC_MAX_QUEUE_ARTICLES);
  const readArticles = sanitizeSnapshotMap(data.readArticles, SYNC_MAX_READ_ARTICLES);
  return {
    kind: SYNC_DOCUMENT_KIND,
    version: SYNC_DOCUMENT_VERSION,
    deviceId: typeof data.deviceId === 'string' ? data.deviceId.slice(0, 100) : 'unknown',
    exportedAt: typeof data.exportedAt === 'number' && Number.isFinite(data.exportedAt) ? data.exportedAt : 0,
    sections: {
      preferences: sanitizedSection(data.sections.preferences, sanitizePreferences),
      reader: sanitizedSection(data.sections.reader, sanitizeReaderSettings),
      theme: sanitizedSection(data.sections.theme, v => (v === 'dark' || v === 'light' || v === 'system' ? v : undefined)),
      notifications: sanitizedSection(data.sections.notifications, sanitizeNotifications),
      briefing: sanitizedSection(data.sections.briefing, sanitizeBriefing),
      androidAuto: sanitizedSection(data.sections.androidAuto, sanitizeAndroidAuto),
      ai: sanitizedSection(data.sections.ai, sanitizeAiSettings),
      tts: sanitizedSection(data.sections.tts, sanitizeTtsSettings),
      flags: sanitizedSection(data.sections.flags, v => {
        if (!isObject(v)) return undefined;
        return {
          autoTranslate: v.autoTranslate === true,
          backgroundPlayback: v.backgroundPlayback === true,
          ...(typeof v.audioSpeed === 'number' && [0.85, 1, 1.25, 1.5, 1.75, 2].includes(v.audioSpeed) ? { audioSpeed: v.audioSpeed } : {}),
        };
      }),
      bookmarkCollections: sanitizedSection(data.sections.bookmarkCollections, v => sanitizeBookmarkCollections(v)),
    },
    sources: sanitizedEntryMap(data.sources, sanitizeSyncSource),
    bookmarks: sanitizedEntryMap(data.bookmarks, sanitizeBookmarkEntry),
    ...(likedArticles !== undefined && { likedArticles }),
    ...(queueArticles !== undefined && { queueArticles }),
    ...(readArticles !== undefined && { readArticles }),
    highlights: sanitizedEntryMap(data.highlights, v => sanitizeHighlights([v])[0] ?? null),
    smartFeeds: sanitizedEntryMap(data.smartFeeds, v => sanitizeSmartFeeds([v])[0] ?? null),
    mutedKeywords: sanitizedEntryMap(data.mutedKeywords, v => sanitizeMutedKeywords([v])[0] ?? null),
    ...(data.followedStories ? { followedStories: sanitizedEntryMap(data.followedStories, v => sanitizeFollowedStories([v])[0] ?? null) } : {}),
    liked: sanitizedSetMap(data.liked),
    disliked: sanitizedSetMap(data.disliked),
    bookmarked: sanitizedSetMap(data.bookmarked),
    read: sanitizedSetMap(data.read),
    radioFavorites: sanitizedSetMap(data.radioFavorites),
    trackedKeywords: sanitizedSetMap(data.trackedKeywords),
    readingQueue: sanitizedSetMap(data.readingQueue),
    dismissedUnsubscribe: sanitizedSetMap(data.dismissedUnsubscribe),
    readingProgress: sanitizeReadingProgress(data.readingProgress),
    audioPositions: sanitizeAudioPositions(data.audioPositions),
    radioPlayCounts: sanitizeNumberMap(data.radioPlayCounts, 500),
    weights: {
      topicWeights: migrateCategoryWeightMap(sanitizeNumberMap(weights.topicWeights), 'max'),
      sourceWeights: sanitizeNumberMap(weights.sourceWeights),
      keywordWeights: sanitizeNumberMap(weights.keywordWeights),
      readingSecondsByTopic: migrateCategoryWeightMap(sanitizeNumberMap(weights.readingSecondsByTopic), 'sum'),
      readingSecondsBySource: sanitizeNumberMap(weights.readingSecondsBySource),
      formatWeights: sanitizeNumberMap(weights.formatWeights),
      regionWeights: sanitizeNumberMap(weights.regionWeights),
      sourceLastOpenedAt: sanitizeNumberMap(weights.sourceLastOpenedAt),
      sourceFirstSeenAt: sanitizeNumberMap(weights.sourceFirstSeenAt),
      totalReadingSeconds: typeof weights.totalReadingSeconds === 'number' && Number.isFinite(weights.totalReadingSeconds) ? Math.max(0, weights.totalReadingSeconds) : 0,
      ...(weightEntries !== undefined && { weightEntries }),
      ...(weightsResetAt !== undefined && { weightsResetAt, weightsResetDeviceId: weightsResetDeviceId ?? 'unknown' }),
    },
  };
}

export function serializeSyncDocument(doc: SyncDocument): string {
  return JSON.stringify(doc);
}

/** Entfernt versehentlich enthaltene Schlüssel aus einem Dokument (Schutzschicht vor dem Senden). */
export function stripSyncSecrets(doc: SyncDocument): SyncDocument {
  const clean = (section?: SyncSection<AiBackupSettings> | SyncSection<TtsBackupSettings>) => {
    if (!section) return section;
    const { ...rest } = section.value as unknown as Record<string, unknown>;
    delete rest.apiKey;
    delete rest.customEndpoint;
    return { ...section, value: rest } as unknown as typeof section;
  };
  return {
    ...doc,
    sections: {
      ...doc.sections,
      ai: clean(doc.sections.ai) as SyncDocument['sections']['ai'],
      tts: clean(doc.sections.tts) as SyncDocument['sections']['tts'],
    },
  };
}

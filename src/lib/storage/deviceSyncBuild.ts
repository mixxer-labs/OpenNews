import { boundArticleEntryMap, WEIGHT_MAP_KEYS } from './deviceSyncCodec';
import { isSafeKey } from './stateSanitizers';
import type { NewsArticle } from '../../types/news';
import {
  SYNC_DOCUMENT_KIND,
  SYNC_DOCUMENT_VERSION,
  SYNC_MAX_LIKED_ARTICLES,
  SYNC_MAX_QUEUE_ARTICLES,
  SYNC_MAX_READ_ARTICLES,
  type SyncDocument,
  type SyncEntry,
  type SyncLedger,
  type SyncLedgerEntry,
  type SyncSection,
  type SyncSetEntry,
  type SyncStamp,
  type SyncStateInput,
  type SyncWeightEntries,
} from './syncTypes';

function fingerprint(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value) ?? '';
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return `${text.length}:${(hash >>> 0).toString(16)}`;
}

/** Wer gewinnt? Neuere Änderung; bei Gleichstand entscheidet die Geräte-ID (auf beiden Geräten gleich). */
export function syncWinner(
  a: SyncStamp & { deletedAt?: number },
  b: SyncStamp & { deletedAt?: number },
): 'a' | 'b' {
  const aTime = Math.max(a.updatedAt, a.deletedAt ?? 0);
  const bTime = Math.max(b.updatedAt, b.deletedAt ?? 0);
  if (aTime !== bTime) return aTime > bTime ? 'a' : 'b';
  return a.deviceId >= b.deviceId ? 'a' : 'b';
}

function deriveEntry<T>(
  current: Map<string, T>,
  ledger: Record<string, SyncLedgerEntry>,
  deviceId: string,
  now: number,
  fingerprintValue: (value: T) => string,
): Record<string, SyncEntry<T>> {
  const result: Record<string, SyncEntry<T>> = {};
  for (const [id, value] of current) {
    if (!isSafeKey(id)) continue;
    const known = Object.hasOwn(ledger, id) ? ledger[id] : undefined;
    const fp = fingerprintValue(value);
    result[id] = known && !known.deletedAt && known.fingerprint === fp
      ? { value, updatedAt: known.updatedAt, deviceId: known.deviceId }
      : { value, updatedAt: now, deviceId };
  }
  for (const [id, known] of Object.entries(ledger)) {
    if (!isSafeKey(id) || current.has(id)) continue;
    result[id] = known.deletedAt
      ? { value: null, updatedAt: known.updatedAt, deviceId: known.deviceId, deletedAt: known.deletedAt }
      : { value: null, updatedAt: now, deviceId, deletedAt: now };
  }
  return result;
}

function stripArticleHtml(article: NewsArticle): NewsArticle {
  if (article.contentHtml === undefined) return article;
  const { contentHtml: _omit, ...snapshot } = article;
  return snapshot;
}

function deriveArticleSnapshots(
  articles: NewsArticle[] | undefined,
  ledger: Record<string, SyncLedgerEntry> | undefined,
  deviceId: string,
  now: number,
  maxItems: number,
): Record<string, SyncEntry<NewsArticle>> | undefined {
  if (articles === undefined) return undefined;
  const map = new Map<string, NewsArticle>();
  for (const article of articles) {
    if (!isSafeKey(article.id) || map.has(article.id)) continue;
    map.set(article.id, stripArticleHtml(article));
  }
  return boundArticleEntryMap(deriveEntry(map, ledger ?? {}, deviceId, now, v => fingerprint(v)), maxItems);
}

function deriveWeightEntries(
  rawMap: Record<string, number> | undefined,
  ledger: Record<string, SyncLedgerEntry> | undefined,
  deviceId: string,
  now: number,
  explicitResetAt: number | undefined,
): Record<string, SyncEntry<number>> {
  const result: Record<string, SyncEntry<number>> = {};
  const current = rawMap ?? {};
  const knownMap = ledger ?? {};
  for (const [key, value] of Object.entries(current)) {
    if (!isSafeKey(key) || typeof value !== 'number' || !Number.isFinite(value)) continue;
    const known = Object.hasOwn(knownMap, key) ? knownMap[key] : undefined;
    const fp = fingerprint(value);
    result[key] = known && known.deletedAt === undefined && known.fingerprint === fp
      ? { value, updatedAt: known.updatedAt, deviceId: known.deviceId }
      : { value, updatedAt: now, deviceId };
  }
  for (const [key, known] of Object.entries(knownMap)) {
    if (!isSafeKey(key) || Object.hasOwn(current, key)) continue;
    if (explicitResetAt !== undefined && Math.max(known.updatedAt, known.deletedAt ?? 0) <= explicitResetAt) continue;
    result[key] = known.deletedAt !== undefined
      ? { value: null, updatedAt: known.updatedAt, deviceId: known.deviceId, deletedAt: known.deletedAt }
      : { value: null, updatedAt: now, deviceId, deletedAt: now };
  }
  return result;
}

function deriveSet(
  currentIds: readonly string[],
  ledger: Record<string, SyncLedgerEntry>,
  deviceId: string,
  now: number,
): Record<string, SyncSetEntry> {
  const current = new Set(currentIds);
  const result: Record<string, SyncSetEntry> = {};
  for (const id of current) {
    const known = ledger[id];
    result[id] = known && !known.deletedAt
      ? { updatedAt: known.updatedAt, deviceId: known.deviceId }
      : { updatedAt: now, deviceId };
  }
  for (const [id, known] of Object.entries(ledger)) {
    if (current.has(id)) continue;
    result[id] = known.deletedAt
      ? { updatedAt: known.updatedAt, deviceId: known.deviceId, deletedAt: known.deletedAt }
      : { updatedAt: now, deviceId, deletedAt: now };
  }
  return result;
}

function deriveSection<T>(
  name: string,
  value: T,
  ledger: SyncLedger,
  deviceId: string,
  now: number,
): SyncSection<T> {
  const known = ledger.sections[name];
  const fp = fingerprint(value);
  return known && !known.deletedAt && known.fingerprint === fp
    ? { value, updatedAt: known.updatedAt, deviceId: known.deviceId }
    : { value, updatedAt: now, deviceId };
}

/** Baut das lokale SyncDocument aus dem aktuellen Zustand (+ Ledger für Zeitstempel/Löschungen). */
export function buildLocalSyncDocument(state: SyncStateInput, ledger: SyncLedger, now = Date.now()): SyncDocument {
  const deviceId = ledger.deviceId;
  const sourceMap = new Map(state.sources.map(s => [s.url, s]));
  const bookmarkMap = new Map(state.bookmarks.map(a => [a.id, a]));
  const highlightMap = new Map(state.highlights.map(h => [h.id, h]));
  const smartFeedMap = new Map(state.smartFeeds.map(f => [f.id, f]));
  const mutedMap = new Map(state.mutedKeywords.map(m => [m.id, m]));
  const followedMap = state.followedStories ? new Map(state.followedStories.map(f => [f.storyId, f])) : null;
  const profile = state.profile;

  const likedArticles = deriveArticleSnapshots(state.likedArticles, ledger.likedArticles, deviceId, now, SYNC_MAX_LIKED_ARTICLES);
  const queueArticles = deriveArticleSnapshots(state.queueArticles, ledger.queueArticles, deviceId, now, SYNC_MAX_QUEUE_ARTICLES);
  const readArticles = deriveArticleSnapshots(state.readArticles, ledger.readArticles, deviceId, now, SYNC_MAX_READ_ARTICLES);
  const explicitResetAt = typeof state.weightsResetAt === 'number' && Number.isFinite(state.weightsResetAt)
    ? state.weightsResetAt
    : undefined;
  const ledgerResetAt = typeof ledger.weightsResetAt === 'number' && Number.isFinite(ledger.weightsResetAt)
    ? ledger.weightsResetAt
    : undefined;
  let weightsResetAt = ledgerResetAt;
  let weightsResetDeviceId = ledgerResetAt !== undefined ? ledger.weightsResetDeviceId : undefined;
  if (explicitResetAt !== undefined && (weightsResetAt === undefined || explicitResetAt > weightsResetAt)) {
    weightsResetAt = explicitResetAt;
    weightsResetDeviceId = deviceId;
  }
  const weightEntries: SyncWeightEntries = {};
  for (const key of WEIGHT_MAP_KEYS) {
    weightEntries[key] = deriveWeightEntries(profile[key], ledger.weightEntries?.[key], deviceId, now, explicitResetAt);
  }

  return {
    kind: SYNC_DOCUMENT_KIND,
    version: SYNC_DOCUMENT_VERSION,
    deviceId,
    exportedAt: now,
    sections: {
      preferences: deriveSection('preferences', state.preferences, ledger, deviceId, now),
      reader: deriveSection('reader', state.reader, ledger, deviceId, now),
      theme: deriveSection('theme', state.theme, ledger, deviceId, now),
      notifications: deriveSection('notifications', state.notifications, ledger, deviceId, now),
      briefing: deriveSection('briefing', state.briefing, ledger, deviceId, now),
      androidAuto: deriveSection('androidAuto', state.androidAuto, ledger, deviceId, now),
      ai: deriveSection('ai', state.ai, ledger, deviceId, now),
      tts: deriveSection('tts', state.tts, ledger, deviceId, now),
      flags: deriveSection('flags', state.flags, ledger, deviceId, now),
      bookmarkCollections: deriveSection('bookmarkCollections', state.bookmarkCollections, ledger, deviceId, now),
    },
    sources: deriveEntry(sourceMap, ledger.sources, deviceId, now, v => fingerprint(v)),
    bookmarks: deriveEntry(bookmarkMap, ledger.bookmarks, deviceId, now, v => fingerprint(v)),
    ...(likedArticles !== undefined && { likedArticles }),
    ...(queueArticles !== undefined && { queueArticles }),
    ...(readArticles !== undefined && { readArticles }),
    highlights: deriveEntry(highlightMap, ledger.highlights, deviceId, now, v => fingerprint(v)),
    smartFeeds: deriveEntry(smartFeedMap, ledger.smartFeeds, deviceId, now, v => fingerprint(v)),
    mutedKeywords: deriveEntry(mutedMap, ledger.mutedKeywords, deviceId, now, v => fingerprint(v)),
    ...(followedMap ? { followedStories: deriveEntry(followedMap, ledger.followedStories ?? {}, deviceId, now, v => fingerprint(v)) } : {}),
    liked: deriveSet(profile.likedIds, ledger.liked, deviceId, now),
    disliked: deriveSet(profile.dislikedIds, ledger.disliked, deviceId, now),
    bookmarked: deriveSet(profile.bookmarkedIds, ledger.bookmarked, deviceId, now),
    read: deriveSet(profile.readIds, ledger.read, deviceId, now),
    radioFavorites: deriveSet(state.radioFavorites, ledger.radioFavorites, deviceId, now),
    trackedKeywords: deriveSet(state.trackedKeywords, ledger.trackedKeywords, deviceId, now),
    readingQueue: deriveSet(state.readingQueueIds, ledger.readingQueue, deviceId, now),
    dismissedUnsubscribe: deriveSet(profile.dismissedUnsubscribeIds ?? [], ledger.dismissedUnsubscribe, deviceId, now),
    readingProgress: state.readingProgress,
    audioPositions: state.audioPositions,
    radioPlayCounts: state.radioPlayCounts,
    weights: {
      topicWeights: profile.topicWeights ?? {},
      sourceWeights: profile.sourceWeights ?? {},
      keywordWeights: profile.keywordWeights ?? {},
      readingSecondsByTopic: profile.readingSecondsByTopic ?? {},
      readingSecondsBySource: profile.readingSecondsBySource ?? {},
      formatWeights: profile.formatWeights ?? {},
      regionWeights: profile.regionWeights ?? {},
      sourceLastOpenedAt: profile.sourceLastOpenedAt ?? {},
      sourceFirstSeenAt: profile.sourceFirstSeenAt ?? {},
      totalReadingSeconds: profile.totalReadingSeconds ?? 0,
      weightEntries,
      ...(weightsResetAt !== undefined && { weightsResetAt, weightsResetDeviceId: weightsResetDeviceId ?? deviceId }),
    },
  };
}

/** Schreibt nach einem Abgleich den Ledger aus dem zusammengeführten Dokument neu. */
export function ledgerFromDocument(doc: SyncDocument, previous: SyncLedger, now = Date.now()): SyncLedger {
  const fpOf = (value: unknown) => fingerprint(value);
  const fromEntries = <T>(entries: Record<string, SyncEntry<T>>, fp: (v: unknown) => string): Record<string, SyncLedgerEntry> => {
    const out: Record<string, SyncLedgerEntry> = {};
    for (const [id, e] of Object.entries(entries)) {
      if (!isSafeKey(id)) continue;
      out[id] = {
        updatedAt: e.updatedAt,
        deviceId: e.deviceId,
        ...(e.deletedAt !== undefined && { deletedAt: e.deletedAt }),
        fingerprint: e.value !== null ? fp(e.value) : fp('null'),
      };
    }
    return out;
  };
  const fromSet = (set: Record<string, SyncSetEntry>): Record<string, SyncLedgerEntry> => {
    const out: Record<string, SyncLedgerEntry> = {};
    for (const [id, e] of Object.entries(set)) {
      if (!isSafeKey(id)) continue;
      out[id] = { updatedAt: e.updatedAt, deviceId: e.deviceId, ...(e.deletedAt !== undefined && { deletedAt: e.deletedAt }), fingerprint: fpOf(id) };
    }
    return out;
  };
  const sections: Record<string, SyncLedgerEntry> = {};
  for (const [name, section] of Object.entries(doc.sections)) {
    if (!section || !isSafeKey(name)) continue;
    sections[name] = { updatedAt: section.updatedAt, deviceId: section.deviceId, fingerprint: fpOf(section.value) };
  }
  const weightEntries: SyncLedger['weightEntries'] = doc.weights.weightEntries
    ? Object.fromEntries(WEIGHT_MAP_KEYS.map(key => [key, fromEntries(doc.weights.weightEntries?.[key] ?? {}, fpOf)]))
    : undefined;
  return {
    ...previous,
    sections,
    sources: fromEntries(doc.sources, v => fpOf(v)),
    bookmarks: fromEntries(doc.bookmarks, fpOf),
    ...(doc.likedArticles !== undefined && { likedArticles: fromEntries(doc.likedArticles, fpOf) }),
    ...(doc.queueArticles !== undefined && { queueArticles: fromEntries(doc.queueArticles, fpOf) }),
    ...(doc.readArticles !== undefined && { readArticles: fromEntries(doc.readArticles, fpOf) }),
    ...(weightEntries !== undefined && { weightEntries }),
    ...(doc.weights.weightsResetAt !== undefined && {
      weightsResetAt: doc.weights.weightsResetAt,
      weightsResetDeviceId: doc.weights.weightsResetDeviceId,
    }),
    highlights: fromEntries(doc.highlights, fpOf),
    smartFeeds: fromEntries(doc.smartFeeds, fpOf),
    mutedKeywords: fromEntries(doc.mutedKeywords, fpOf),
    ...(doc.followedStories ? { followedStories: fromEntries(doc.followedStories, fpOf) } : {}),
    liked: fromSet(doc.liked),
    disliked: fromSet(doc.disliked),
    bookmarked: fromSet(doc.bookmarked),
    read: fromSet(doc.read),
    radioFavorites: fromSet(doc.radioFavorites),
    trackedKeywords: fromSet(doc.trackedKeywords),
    readingQueue: fromSet(doc.readingQueue),
    dismissedUnsubscribe: fromSet(doc.dismissedUnsubscribe),
    lastSyncAt: now,
  };
}

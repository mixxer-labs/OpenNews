import { syncWinner } from './deviceSyncBuild';
import { boundArticleEntryMap, WEIGHT_MAP_KEYS } from './deviceSyncCodec';
import { isSafeKey } from './stateSanitizers';
import type { NewsSource } from '../../types/news';
import type { AudioPositionEntry, ReadingProgressEntry } from '../reader/readerExtras';
import {
  SYNC_DOCUMENT_KIND,
  SYNC_DOCUMENT_VERSION,
  SYNC_MAX_LIKED_ARTICLES,
  SYNC_MAX_QUEUE_ARTICLES,
  SYNC_MAX_READ_ARTICLES,
  SYNC_TOMBSTONE_TTL_MS,
  type MaterializedSyncState,
  type SyncConflict,
  type SyncDocument,
  type SyncEntry,
  type SyncSection,
  type SyncSetEntry,
  type SyncWeightEntries,
  type SyncWeightMapKey,
  type SyncWeights,
} from './syncTypes';

function mergeSections<T>(
  a: SyncSection<T> | undefined,
  b: SyncSection<T> | undefined,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): SyncSection<T> | undefined {
  if (!a) return b;
  if (!b) return a;
  if (JSON.stringify(a.value) === JSON.stringify(b.value)) return syncWinner(a, b) === 'a' ? a : b;
  const winner = syncWinner(a, b) === 'a' ? a : b;
  conflicts.push({ kind, id: kind, winnerDeviceId: winner.deviceId, at: Math.max(winner.updatedAt, Math.floor(now)) });
  return winner;
}

function pruneTombstone<T>(entry: SyncEntry<T>, cutoff: number): boolean {
  return entry.value === null && (entry.deletedAt ?? 0) < cutoff;
}

function mergeEntries<T>(
  a: Record<string, SyncEntry<T>>,
  b: Record<string, SyncEntry<T>>,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): Record<string, SyncEntry<T>> {
  const cutoff = now - SYNC_TOMBSTONE_TTL_MS;
  const result: Record<string, SyncEntry<T>> = {};
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    if (!isSafeKey(id)) continue;
    const left = Object.hasOwn(a, id) ? a[id] : undefined;
    const right = Object.hasOwn(b, id) ? b[id] : undefined;
    if (!left) {
      if (!pruneTombstone(right as SyncEntry<T>, cutoff)) result[id] = right as SyncEntry<T>;
      continue;
    }
    if (!right) {
      if (!pruneTombstone(left, cutoff)) result[id] = left;
      continue;
    }
    const winner = syncWinner(left, right) === 'a' ? left : right;
    if (JSON.stringify(left.value) !== JSON.stringify(right.value)) {
      conflicts.push({ kind, id, winnerDeviceId: winner.deviceId, at: winner.updatedAt });
    }
    if (!pruneTombstone(winner, cutoff)) result[id] = winner;
  }
  return result;
}

function mergeSets(
  a: Record<string, SyncSetEntry>,
  b: Record<string, SyncSetEntry>,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): Record<string, SyncSetEntry> {
  const cutoff = now - SYNC_TOMBSTONE_TTL_MS;
  const result: Record<string, SyncSetEntry> = {};
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    if (!isSafeKey(id)) continue;
    const left = Object.hasOwn(a, id) ? a[id] : undefined;
    const right = Object.hasOwn(b, id) ? b[id] : undefined;
    if (!left || !right) {
      const only = (left ?? right) as SyncSetEntry;
      if (!(only.deletedAt !== undefined && only.deletedAt < cutoff)) result[id] = only;
      continue;
    }
    const winner = syncWinner(left, right) === 'a' ? left : right;
    const leftAlive = left.deletedAt === undefined;
    const rightAlive = right.deletedAt === undefined;
    if (leftAlive !== rightAlive) {
      conflicts.push({ kind, id, winnerDeviceId: winner.deviceId, at: Math.max(left.updatedAt, right.updatedAt) });
    }
    if (!(winner.deletedAt !== undefined && winner.deletedAt < cutoff)) result[id] = winner;
  }
  return result;
}

function mergeMaxMap(a: Record<string, number>, b: Record<string, number>, minValue?: number): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!isSafeKey(key)) continue;
    const values = [Object.hasOwn(a, key) ? a[key] : undefined, Object.hasOwn(b, key) ? b[key] : undefined]
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (!values.length) continue;
    const best = Math.max(...values);
    if (minValue !== undefined && best < minValue) continue;
    result[key] = best;
  }
  return result;
}

function mergeFirstSeenMap(a: Record<string, number>, b: Record<string, number>, minValue?: number): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!isSafeKey(key)) continue;
    const values = [Object.hasOwn(a, key) ? a[key] : undefined, Object.hasOwn(b, key) ? b[key] : undefined]
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && (minValue === undefined || v >= minValue));
    if (values.length) result[key] = Math.min(...values);
  }
  return result;
}

function mergeResetStamp(
  local: SyncWeights,
  remote: SyncWeights,
): { resetAt?: number; resetDeviceId?: string } {
  const lAt = typeof local.weightsResetAt === 'number' && Number.isFinite(local.weightsResetAt) ? local.weightsResetAt : undefined;
  const rAt = typeof remote.weightsResetAt === 'number' && Number.isFinite(remote.weightsResetAt) ? remote.weightsResetAt : undefined;
  if (lAt === undefined && rAt === undefined) return {};
  if (lAt === undefined) return { resetAt: rAt, resetDeviceId: remote.weightsResetDeviceId ?? '' };
  if (rAt === undefined) return { resetAt: lAt, resetDeviceId: local.weightsResetDeviceId ?? '' };
  const lDev = local.weightsResetDeviceId ?? '';
  const rDev = remote.weightsResetDeviceId ?? '';
  return syncWinner({ updatedAt: lAt, deviceId: lDev }, { updatedAt: rAt, deviceId: rDev }) === 'a'
    ? { resetAt: lAt, resetDeviceId: lDev }
    : { resetAt: rAt, resetDeviceId: rDev };
}

function effectiveWeightEntries(doc: SyncDocument, key: SyncWeightMapKey): Record<string, SyncEntry<number>> {
  const explicit = doc.weights.weightEntries?.[key];
  if (explicit) {
    const out: Record<string, SyncEntry<number>> = {};
    for (const [k, entry] of Object.entries(explicit)) {
      if (isSafeKey(k)) out[k] = entry;
    }
    return out;
  }
  const legacyMap = doc.weights[key] ?? {};
  const fallbackAt = Number.isFinite(doc.exportedAt) ? doc.exportedAt : 0;
  const out: Record<string, SyncEntry<number>> = {};
  for (const [k, value] of Object.entries(legacyMap)) {
    if (!isSafeKey(k) || typeof value !== 'number' || !Number.isFinite(value)) continue;
    out[k] = { value, updatedAt: fallbackAt, deviceId: doc.deviceId };
  }
  return out;
}

function mergeWeightEntryMap(
  localEntries: Record<string, SyncEntry<number>>,
  remoteEntries: Record<string, SyncEntry<number>>,
  resetAt: number | undefined,
  kind: string,
  conflicts: SyncConflict[],
  now: number,
): { entries: Record<string, SyncEntry<number>>; values: Record<string, number> } {
  const cutoff = now - SYNC_TOMBSTONE_TTL_MS;
  const entries: Record<string, SyncEntry<number>> = {};
  const values: Record<string, number> = {};
  for (const key of new Set([...Object.keys(localEntries), ...Object.keys(remoteEntries)])) {
    if (!isSafeKey(key)) continue;
    const left = Object.hasOwn(localEntries, key) ? localEntries[key] : undefined;
    const right = Object.hasOwn(remoteEntries, key) ? remoteEntries[key] : undefined;
    let winner: SyncEntry<number>;
    if (!left) {
      winner = right as SyncEntry<number>;
    } else if (!right) {
      winner = left;
    } else {
      winner = syncWinner(left, right) === 'a' ? left : right;
      if (left.value !== right.value) {
        conflicts.push({ kind, id: key, winnerDeviceId: winner.deviceId, at: Math.max(winner.updatedAt, winner.deletedAt ?? 0) });
      }
    }
    if (resetAt !== undefined && Math.max(winner.updatedAt, winner.deletedAt ?? 0) < resetAt) continue;
    if (pruneTombstone(winner, cutoff)) continue;
    entries[key] = winner;
    if (winner.value !== null && typeof winner.value === 'number' && Number.isFinite(winner.value)) {
      values[key] = winner.value;
    }
  }
  return { entries, values };
}

export function mergeSyncDocuments(local: SyncDocument, remote: SyncDocument, now = Date.now()): { document: SyncDocument; conflicts: SyncConflict[] } {
  const conflicts: SyncConflict[] = [];
  const sections = {
    preferences: mergeSections(local.sections.preferences, remote.sections.preferences, 'Einstellungen', conflicts, now),
    reader: mergeSections(local.sections.reader, remote.sections.reader, 'Reader', conflicts, now),
    theme: mergeSections(local.sections.theme, remote.sections.theme, 'Design', conflicts, now),
    notifications: mergeSections(local.sections.notifications, remote.sections.notifications, 'Benachrichtigungen', conflicts, now),
    briefing: mergeSections(local.sections.briefing, remote.sections.briefing, 'Tagesbriefing', conflicts, now),
    androidAuto: mergeSections(local.sections.androidAuto, remote.sections.androidAuto, 'Android Auto', conflicts, now),
    ai: mergeSections(local.sections.ai, remote.sections.ai, 'KI', conflicts, now),
    tts: mergeSections(local.sections.tts, remote.sections.tts, 'Vorlesen', conflicts, now),
    flags: mergeSections(local.sections.flags, remote.sections.flags, 'Wiedergabe', conflicts, now),
    bookmarkCollections: mergeSections(local.sections.bookmarkCollections, remote.sections.bookmarkCollections, 'Lesezeichen-Ordner', conflicts, now),
  };

  const liked = mergeSets(local.liked, remote.liked, 'Like', conflicts, now);
  const disliked = mergeSets(local.disliked, remote.disliked, 'Dislike', conflicts, now);

  for (const id of new Set([...Object.keys(liked), ...Object.keys(disliked)])) {
    if (!isSafeKey(id)) continue;
    const l = Object.hasOwn(liked, id) ? liked[id] : undefined;
    const d = Object.hasOwn(disliked, id) ? disliked[id] : undefined;
    if (!l || !d || l.deletedAt !== undefined || d.deletedAt !== undefined) continue;
    const winner = syncWinner(l, d) === 'a' ? l : d;
    if (winner === l) {
      disliked[id] = { updatedAt: l.updatedAt, deviceId: l.deviceId, deletedAt: l.updatedAt };
    } else {
      liked[id] = { updatedAt: d.updatedAt, deviceId: d.deviceId, deletedAt: d.updatedAt };
    }
    conflicts.push({ kind: 'Like/Dislike', id, winnerDeviceId: winner.deviceId, at: Math.max(l.updatedAt, d.updatedAt) });
  }

  const readingProgress: Record<string, ReadingProgressEntry> = {};
  for (const key of new Set([...Object.keys(local.readingProgress), ...Object.keys(remote.readingProgress)])) {
    if (!isSafeKey(key)) continue;
    const l = Object.hasOwn(local.readingProgress, key) ? local.readingProgress[key] : undefined;
    const r = Object.hasOwn(remote.readingProgress, key) ? remote.readingProgress[key] : undefined;
    readingProgress[key] = !l ? (r as ReadingProgressEntry) : !r ? l : l.updatedAt >= r.updatedAt ? l : r;
  }
  const audioPositions: Record<string, AudioPositionEntry> = {};
  for (const key of new Set([...Object.keys(local.audioPositions), ...Object.keys(remote.audioPositions)])) {
    if (!isSafeKey(key)) continue;
    const l = Object.hasOwn(local.audioPositions, key) ? local.audioPositions[key] : undefined;
    const r = Object.hasOwn(remote.audioPositions, key) ? remote.audioPositions[key] : undefined;
    audioPositions[key] = !l ? (r as AudioPositionEntry) : !r ? l : l.updatedAt >= r.updatedAt ? l : r;
  }

  const { resetAt, resetDeviceId } = mergeResetStamp(local.weights, remote.weights);
  const mergedWeightEntries: SyncWeightEntries = {};
  const mergedWeightValues = {} as Record<SyncWeightMapKey, Record<string, number>>;
  for (const key of WEIGHT_MAP_KEYS) {
    const merged = mergeWeightEntryMap(
      effectiveWeightEntries(local, key),
      effectiveWeightEntries(remote, key),
      resetAt,
      'Gewicht',
      conflicts,
      now,
    );
    mergedWeightEntries[key] = merged.entries;
    mergedWeightValues[key] = merged.values;
  }

  const likedArticles = local.likedArticles !== undefined || remote.likedArticles !== undefined
    ? boundArticleEntryMap(mergeEntries(local.likedArticles ?? {}, remote.likedArticles ?? {}, 'Like-Artikel', conflicts, now), SYNC_MAX_LIKED_ARTICLES)
    : undefined;
  const queueArticles = local.queueArticles !== undefined || remote.queueArticles !== undefined
    ? boundArticleEntryMap(mergeEntries(local.queueArticles ?? {}, remote.queueArticles ?? {}, 'Leseliste-Artikel', conflicts, now), SYNC_MAX_QUEUE_ARTICLES)
    : undefined;
  const readArticles = local.readArticles !== undefined || remote.readArticles !== undefined
    ? boundArticleEntryMap(mergeEntries(local.readArticles ?? {}, remote.readArticles ?? {}, 'Verlauf-Artikel', conflicts, now), SYNC_MAX_READ_ARTICLES)
    : undefined;

  const document: SyncDocument = {
    kind: SYNC_DOCUMENT_KIND,
    version: SYNC_DOCUMENT_VERSION,
    deviceId: local.deviceId,
    exportedAt: now,
    sections,
    sources: mergeEntries(local.sources, remote.sources, 'Quelle', conflicts, now),
    bookmarks: mergeEntries(local.bookmarks, remote.bookmarks, 'Lesezeichen', conflicts, now),
    ...(likedArticles !== undefined && { likedArticles }),
    ...(queueArticles !== undefined && { queueArticles }),
    ...(readArticles !== undefined && { readArticles }),
    highlights: mergeEntries(local.highlights, remote.highlights, 'Markierung', conflicts, now),
    smartFeeds: mergeEntries(local.smartFeeds, remote.smartFeeds, 'Smart-Feed', conflicts, now),
    mutedKeywords: mergeEntries(local.mutedKeywords, remote.mutedKeywords, 'Stummgeschaltetes Wort', conflicts, now),
    ...((local.followedStories || remote.followedStories)
      ? {
          followedStories: mergeEntries(
            local.followedStories ?? {},
            remote.followedStories ?? {},
            'Gefolgte Story',
            conflicts,
            now,
          ),
        }
      : {}),
    liked,
    disliked,
    bookmarked: mergeSets(local.bookmarked, remote.bookmarked, 'Lesezeichen-Liste', conflicts, now),
    read: mergeSets(local.read, remote.read, 'Gelesen', conflicts, now),
    radioFavorites: mergeSets(local.radioFavorites, remote.radioFavorites, 'Radio-Favorit', conflicts, now),
    trackedKeywords: mergeSets(local.trackedKeywords, remote.trackedKeywords, 'Beobachtetes Wort', conflicts, now),
    readingQueue: mergeSets(local.readingQueue, remote.readingQueue, 'Leseliste', conflicts, now),
    dismissedUnsubscribe: mergeSets(local.dismissedUnsubscribe, remote.dismissedUnsubscribe, 'Quellen-Hinweis', conflicts, now),
    readingProgress,
    audioPositions,
    radioPlayCounts: mergeMaxMap(local.radioPlayCounts, remote.radioPlayCounts),
    weights: {
      topicWeights: mergedWeightValues.topicWeights,
      sourceWeights: mergedWeightValues.sourceWeights,
      keywordWeights: mergedWeightValues.keywordWeights,
      readingSecondsByTopic: mergeMaxMap(local.weights.readingSecondsByTopic, remote.weights.readingSecondsByTopic),
      readingSecondsBySource: mergeMaxMap(local.weights.readingSecondsBySource, remote.weights.readingSecondsBySource),
      formatWeights: mergedWeightValues.formatWeights,
      regionWeights: mergedWeightValues.regionWeights,
      sourceLastOpenedAt: mergeMaxMap(local.weights.sourceLastOpenedAt, remote.weights.sourceLastOpenedAt, resetAt),
      sourceFirstSeenAt: mergeFirstSeenMap(local.weights.sourceFirstSeenAt, remote.weights.sourceFirstSeenAt, resetAt),
      totalReadingSeconds: Math.max(local.weights.totalReadingSeconds ?? 0, remote.weights.totalReadingSeconds ?? 0),
      weightEntries: mergedWeightEntries,
      ...(resetAt !== undefined && { weightsResetAt: resetAt, weightsResetDeviceId: resetDeviceId ?? '' }),
    },
  };
  return { document, conflicts };
}

function aliveIds(set: Record<string, SyncSetEntry>): string[] {
  return Object.entries(set).filter(([, e]) => e.deletedAt === undefined).map(([id]) => id);
}

function aliveValues<T>(entries: Record<string, SyncEntry<T>>): T[] {
  return Object.values(entries).filter((e): e is SyncEntry<T> & { value: T } => e.value !== null).map(e => e.value);
}

/** Macht aus einem zusammengeführten Dokument den Zustand, den die App anwenden kann. */
export function materializeSyncDocument(doc: SyncDocument): MaterializedSyncState {
  const sources: NewsSource[] = [];
  const removedSourceUrls: string[] = [];
  for (const [url, entry] of Object.entries(doc.sources)) {
    if (entry.value) sources.push(entry.value);
    else removedSourceUrls.push(url);
  }
  const bookmarks = aliveValues(doc.bookmarks);
  return {
    preferences: doc.sections.preferences?.value,
    reader: doc.sections.reader?.value,
    theme: doc.sections.theme?.value,
    notifications: doc.sections.notifications?.value,
    briefing: doc.sections.briefing?.value,
    androidAuto: doc.sections.androidAuto?.value,
    ai: doc.sections.ai?.value,
    tts: doc.sections.tts?.value,
    flags: doc.sections.flags?.value,
    bookmarkCollections: doc.sections.bookmarkCollections?.value,
    sources,
    removedSourceUrls,
    bookmarks,
    removedBookmarkIds: Object.entries(doc.bookmarks).filter(([, e]) => e.value === null).map(([id]) => id),
    likedArticles: aliveValues(doc.likedArticles ?? {}),
    queueArticles: aliveValues(doc.queueArticles ?? {}),
    readArticles: aliveValues(doc.readArticles ?? {}),
    highlights: aliveValues(doc.highlights),
    smartFeeds: aliveValues(doc.smartFeeds),
    mutedKeywords: aliveValues(doc.mutedKeywords),
    ...(doc.followedStories ? { followedStories: aliveValues(doc.followedStories) } : {}),
    likedIds: aliveIds(doc.liked),
    dislikedIds: aliveIds(doc.disliked),
    bookmarkedIds: aliveIds(doc.bookmarked),
    readIds: aliveIds(doc.read),
    radioFavorites: aliveIds(doc.radioFavorites),
    trackedKeywords: aliveIds(doc.trackedKeywords),
    readingQueueIds: aliveIds(doc.readingQueue),
    dismissedUnsubscribeIds: aliveIds(doc.dismissedUnsubscribe),
    readingProgress: doc.readingProgress,
    audioPositions: doc.audioPositions,
    radioPlayCounts: doc.radioPlayCounts,
    weights: doc.weights,
  };
}

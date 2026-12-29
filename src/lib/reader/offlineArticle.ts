import { Capacitor, registerPlugin } from '@capacitor/core';
import { isSafeClientHttpUrl as isSafeHttpUrl } from '../api/clientHttpUrl.ts';
import { isQuotaExceededError, registerStorageRecoveryHandler } from '../storage/storage.ts';

export interface SafeFetchImageResult {
  data: string;
  contentType: string;
}

interface SafeFetchPlugin {
  fetchImage(options: { url: string; maxBytes?: number }): Promise<SafeFetchImageResult>;
}

const SafeFetch = registerPlugin<SafeFetchPlugin>('SafeFetch');

type NativeImageFetcher = (options: { url: string; maxBytes?: number }) => Promise<SafeFetchImageResult>;
let nativeImageFetcherOverride: NativeImageFetcher | null = null;

export function setNativeImageFetcherForTests(fetcher: NativeImageFetcher | null): void {
  nativeImageFetcherOverride = fetcher;
}

export interface OfflineArticle {
  paragraphs: string[];
  headingIndexes: number[];
  image?: Blob;
  imageUrl?: string;
  manual?: boolean;
  savedAt?: number;
  lastAccessedAt?: number;
}

export interface OfflineArticleRecord {
  link: string;
  paragraphs: string[];
  headingIndexes: number[];
  manual: boolean;
  savedAt: number;
  lastAccessedAt?: number;
  image?: Blob;
  imageUrl?: string;
}

export interface OfflineStorageStats {
  totalCount: number;
  manualCount: number;
  preloadCount: number;
  estimatedBytes: number;
  lastSavedAt: number | null;
}

export interface OfflineStoreAdapter {
  get(link: string): Promise<OfflineArticleRecord | undefined>;
  put(record: OfflineArticleRecord): Promise<void>;
  delete(link: string): Promise<void>;
  getAll(): Promise<OfflineArticleRecord[]>;
}

const DB_NAME = 'opennews-offline-reader';
const DB_VERSION = 1;
const STORE_NAME = 'articles';
const LEGACY_CACHE = 'opennews-offline-reader-v1';
const IMAGE_CACHE = 'opennews-offline-images-v1';

export const MAX_MANUAL_OFFLINE_ARTICLES = 120;
export const MAX_PRELOAD_OFFLINE_ARTICLES = 60;
export const MAX_MANUAL_OFFLINE_BYTES = 60 * 1024 * 1024;
export const MAX_PRELOAD_OFFLINE_BYTES = 20 * 1024 * 1024;
export const MAX_OFFLINE_IMAGE_BYTES = 2 * 1024 * 1024;
const LRU_TOUCH_INTERVAL_MS = 60_000;

const IMAGE_MIME_RE = /^image\/(jpeg|jpg|png|webp|gif|avif)(;|$)/i;

let dbPromise: Promise<IDBDatabase> | null = null;

function openOfflineDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'link' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open offline IndexedDB'));
    };
  });
  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

const indexedDbAdapter: OfflineStoreAdapter = {
  async get(link) {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    return idbRequest<OfflineArticleRecord | undefined>(tx.objectStore(STORE_NAME).get(link));
  },
  async put(record) {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await idbRequest(tx.objectStore(STORE_NAME).put(record));
  },
  async delete(link) {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    await idbRequest(tx.objectStore(STORE_NAME).delete(link));
  },
  async getAll() {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    return idbRequest<OfflineArticleRecord[]>(tx.objectStore(STORE_NAME).getAll());
  },
};

let activeAdapter: OfflineStoreAdapter = indexedDbAdapter;
let activeProtectedLinks: ReadonlySet<string> = new Set();

export function setOfflineStoreAdapterForTests(adapter: OfflineStoreAdapter | null): void {
  activeAdapter = adapter ?? indexedDbAdapter;
}

/**
 * Registers links of bookmarked, saved, or queued articles so automatic quota
 * recovery and LRU pruning never evict them even if originally auto-preloaded.
 */
export function setProtectedOfflineLinks(links: ReadonlySet<string>): void {
  activeProtectedLinks = new Set(links);
}

export function isOfflineStorageSupported(): boolean {
  return typeof indexedDB !== 'undefined' || activeAdapter !== indexedDbAdapter;
}

function legacyCacheKey(link: string): string {
  const origin = typeof location !== 'undefined' && location.origin && location.origin !== 'null'
    ? location.origin
    : 'https://opennews.local';
  const url = new URL('/opennews-offline-reader', origin);
  url.searchParams.set('article', link);
  return url.href;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

export function resolveSafeImageUrl(imageUrl: string | undefined): string | undefined {
  if (!imageUrl) return undefined;
  try {
    const baseOrigin = typeof location !== 'undefined' && location.origin && location.origin !== 'null'
      ? location.origin
      : 'https://opennews.local';
    const resolved = new URL(imageUrl, baseOrigin);
    return isSafeHttpUrl(resolved.href) ? resolved.href : undefined;
  } catch {
    return undefined;
  }
}

async function fetchOfflineImageBlob(imageUrl: string, allowDirectCrossOrigin = true): Promise<Blob | undefined> {
  try {
    const baseOrigin = typeof location !== 'undefined' && location.origin && location.origin !== 'null'
      ? location.origin
      : 'https://opennews.local';
    const resolved = new URL(imageUrl, baseOrigin);
    if (!isSafeHttpUrl(resolved.href)) return undefined;

    if (nativeImageFetcherOverride || Capacitor.isNativePlatform()) {
      const fetchNative = nativeImageFetcherOverride ?? ((opts: { url: string; maxBytes?: number }) => SafeFetch.fetchImage(opts));
      const resp = await fetchNative({
        url: resolved.href,
        maxBytes: MAX_OFFLINE_IMAGE_BYTES,
      });
      if (!resp || typeof resp.data !== 'string') return undefined;
      const mime = String(resp.contentType || '').split(';')[0].trim().toLowerCase() || 'image/jpeg';
      if (!IMAGE_MIME_RE.test(mime)) return undefined;
      const blob = base64ToBlob(resp.data, mime);
      return blob.size > 0 && blob.size <= MAX_OFFLINE_IMAGE_BYTES ? blob : undefined;
    }

    // Web: background preloads and batch offline packs skip direct cross-origin CORS fetches to avoid
    // noisy browser console errors, falling straight through to opaque CacheStorage caching.
    if (allowDirectCrossOrigin || resolved.origin === baseOrigin) {
      try {
        const response = await fetch(resolved.href, {
          signal: AbortSignal.timeout(4000),
          credentials: 'omit',
        });
        if (response.ok && IMAGE_MIME_RE.test(response.headers.get('content-type') ?? '')) {
          const blob = await response.blob();
          if (blob.size > 0 && blob.size <= MAX_OFFLINE_IMAGE_BYTES) return blob;
        }
      } catch {
        // Fall through to best-effort CacheStorage caching
      }
    }

    if (typeof caches !== 'undefined') {
      try {
        const opaqueResp = await fetch(resolved.href, {
          mode: 'no-cors',
          credentials: 'omit',
          signal: AbortSignal.timeout(4000),
        });
        if (opaqueResp.type === 'opaque' || opaqueResp.ok) {
          const cache = await caches.open(IMAGE_CACHE);
          await cache.put(resolved.href, opaqueResp);
        }
      } catch {
        // Non-fatal: article text remains readable offline
      }
    }
  } catch {
    // Non-fatal: invalid URL or network failure
  }
  return undefined;
}

function isValidOfflineRecord(value: unknown): value is OfflineArticleRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Partial<OfflineArticleRecord>;
  return typeof r.link === 'string' && r.link.length > 0 && Array.isArray(r.paragraphs);
}

function estimateRecordBytes(record: OfflineArticleRecord): number {
  let bytes = record.link.length * 2 + (record.imageUrl?.length ?? 0) * 2;
  for (const p of record.paragraphs) {
    if (typeof p === 'string') bytes += p.length * 2;
  }
  if (record.image && typeof record.image.size === 'number' && Number.isFinite(record.image.size)) {
    bytes += record.image.size;
  }
  return bytes;
}

function accessTimestamp(record: OfflineArticleRecord): number {
  const accessed = record.lastAccessedAt;
  if (typeof accessed === 'number' && Number.isFinite(accessed) && accessed > 0) return accessed;
  return Number.isFinite(record.savedAt) ? record.savedAt : 0;
}

async function deleteCachedImages(urls: readonly string[]): Promise<void> {
  if (!urls.length || typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(IMAGE_CACHE);
    await Promise.all(urls.map(url => cache.delete(url).catch(() => false)));
  } catch {
    // Non-fatal: CacheStorage may be unavailable
  }
}

function collectEvictions(
  items: OfflineArticleRecord[],
  maxCount: number,
  maxBytes: number,
  protectedLinks: ReadonlySet<string>,
): OfflineArticleRecord[] {
  const ordered = [...items].sort((a, b) => accessTimestamp(a) - accessTimestamp(b));
  let totalCount = ordered.length;
  let totalBytes = ordered.reduce((sum, item) => sum + estimateRecordBytes(item), 0);
  const evicted: OfflineArticleRecord[] = [];
  for (const item of ordered) {
    if (totalCount <= maxCount && totalBytes <= maxBytes) break;
    if (protectedLinks.has(item.link)) continue;
    evicted.push(item);
    totalCount -= 1;
    totalBytes -= estimateRecordBytes(item);
  }
  return evicted;
}

async function pruneOfflineBudget(
  adapter: OfflineStoreAdapter,
  options: {
    protectedLinks?: ReadonlySet<string>;
    maxPreloadArticles?: number;
    maxPreloadBytes?: number;
    maxManualArticles?: number;
    maxManualBytes?: number;
  } = {},
): Promise<number> {
  const protectedLinks = new Set<string>(activeProtectedLinks);
  if (options.protectedLinks) {
    for (const link of options.protectedLinks) protectedLinks.add(link);
  }
  const all = (await adapter.getAll()).filter(isValidOfflineRecord);
  const manual = all.filter(item => item.manual);
  const preloaded = all.filter(item => !item.manual);

  const evicted = [
    ...collectEvictions(
      preloaded,
      options.maxPreloadArticles ?? MAX_PRELOAD_OFFLINE_ARTICLES,
      options.maxPreloadBytes ?? MAX_PRELOAD_OFFLINE_BYTES,
      protectedLinks,
    ),
    ...collectEvictions(
      manual,
      options.maxManualArticles ?? MAX_MANUAL_OFFLINE_ARTICLES,
      options.maxManualBytes ?? MAX_MANUAL_OFFLINE_BYTES,
      protectedLinks,
    ),
  ];
  if (!evicted.length) return 0;
  const imageUrls = evicted.map(item => resolveSafeImageUrl(item.imageUrl)).filter((u): u is string => Boolean(u));
  await Promise.all(evicted.map(item => adapter.delete(item.link)));
  await deleteCachedImages(imageUrls);
  return evicted.length;
}

/**
 * Aggressively trims auto-preloaded offline articles when storage quota is tight,
 * preserving manually saved and bookmarked articles.
 */
export async function pruneOfflinePreloadsForQuota(
  protectedLinks?: ReadonlySet<string>,
): Promise<number> {
  if (!isOfflineStorageSupported()) return 0;
  try {
    return await pruneOfflineBudget(activeAdapter, {
      protectedLinks,
      maxPreloadArticles: 0,
      maxPreloadBytes: 0,
    });
  } catch {
    return 0;
  }
}

registerStorageRecoveryHandler(() => {
  void pruneOfflinePreloadsForQuota();
});

export async function readOfflineArticle(link: string): Promise<OfflineArticle | undefined> {
  if (isOfflineStorageSupported()) {
    try {
      const record = await activeAdapter.get(link);
      if (isValidOfflineRecord(record)) {
        const now = Date.now();
        if (now - (record.lastAccessedAt ?? 0) > LRU_TOUCH_INTERVAL_MS) {
          void activeAdapter.put({ ...record, lastAccessedAt: now }).catch(() => {});
        }
        const safeImageUrl = resolveSafeImageUrl(record.imageUrl);
        return {
          paragraphs: record.paragraphs.filter((p): p is string => typeof p === 'string'),
          headingIndexes: Array.isArray(record.headingIndexes) ? record.headingIndexes : [],
          image: record.image,
          ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
          manual: record.manual,
          savedAt: record.savedAt,
          ...(record.lastAccessedAt !== undefined ? { lastAccessedAt: record.lastAccessedAt } : {}),
        };
      }
    } catch {
      // Fall through to legacy CacheStorage if IndexedDB is temporarily unavailable
    }
  }

  // Backwards compatibility for articles saved before IndexedDB migration
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(LEGACY_CACHE);
      const response = await cache.match(legacyCacheKey(link));
      if (!response) return undefined;
      const data = await response.formData();
      const image = data.get('image');
      const text = JSON.parse(String(data.get('text'))) as Pick<OfflineArticle, 'paragraphs' | 'headingIndexes'>;
      return { ...text, image: image instanceof Blob ? image : undefined, manual: true };
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export async function storeOfflineArticle(
  link: string,
  paragraphs: string[],
  headingIndexes: number[],
  imageUrl?: string,
  options: {
    manual?: boolean;
    now?: number;
    lastAccessedAt?: number;
    skipCrossOriginImageFetch?: boolean;
    protectedLinks?: ReadonlySet<string>;
  } = {},
): Promise<boolean> {
  if (!isOfflineStorageSupported()) {
    throw new Error('Offline storage unavailable');
  }
  const existingRaw = await activeAdapter.get(link).catch(() => undefined);
  const existing = isValidOfflineRecord(existingRaw) ? existingRaw : undefined;
  const manual = options.manual ?? existing?.manual ?? true;
  const allowDirectCrossOrigin = manual && !options.skipCrossOriginImageFetch;
  const safeImageUrl = resolveSafeImageUrl(imageUrl);
  const safeExistingImageUrl = resolveSafeImageUrl(existing?.imageUrl);
  const storedImageUrl = safeImageUrl ?? safeExistingImageUrl;
  const image = safeImageUrl ? await fetchOfflineImageBlob(safeImageUrl, allowDirectCrossOrigin) : existing?.image;
  const now = options.now ?? Date.now();
  const baseRecord: OfflineArticleRecord = {
    link,
    paragraphs,
    headingIndexes,
    manual: existing?.manual ? true : manual,
    savedAt: now,
    lastAccessedAt: options.lastAccessedAt ?? now,
    ...(storedImageUrl ? { imageUrl: storedImageUrl } : {}),
  };
  let savedWithImage = Boolean(image);
  const recordWithImage: OfflineArticleRecord = image ? { ...baseRecord, image } : baseRecord;
  try {
    await activeAdapter.put(recordWithImage);
  } catch (err) {
    if (!isQuotaExceededError(err)) throw err;
    const keepLinks = new Set(options.protectedLinks ?? []);
    keepLinks.add(link);
    await pruneOfflineBudget(activeAdapter, {
      protectedLinks: keepLinks,
      maxPreloadArticles: 0,
      maxPreloadBytes: 0,
    });
    try {
      await activeAdapter.put(recordWithImage);
    } catch (retryErr) {
      if (!isQuotaExceededError(retryErr) || !image) throw retryErr;
      await activeAdapter.put(baseRecord);
      savedWithImage = false;
    }
  }
  await pruneOfflineBudget(activeAdapter, { protectedLinks: options.protectedLinks });
  return savedWithImage;
}

export async function removeOfflineArticle(link: string): Promise<void> {
  if (isOfflineStorageSupported()) {
    const existing = await activeAdapter.get(link).catch(() => undefined);
    const imageUrl = isValidOfflineRecord(existing) ? resolveSafeImageUrl(existing.imageUrl) : undefined;
    await activeAdapter.delete(link).catch(() => {});
    if (imageUrl) await deleteCachedImages([imageUrl]);
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(LEGACY_CACHE);
      await cache.delete(legacyCacheKey(link));
    } catch {
      // Ignore legacy cache cleanup errors
    }
  }
}

/**
 * Returns all article links currently stored offline in IndexedDB.
 */
export async function listOfflineArticleLinks(): Promise<string[]> {
  if (!isOfflineStorageSupported()) return [];
  try {
    const all = await activeAdapter.getAll();
    return all.filter(isValidOfflineRecord).map(item => item.link);
  } catch {
    return [];
  }
}

/**
 * Returns a link -> plain body text map for all offline-stored articles so full-text search
 * can search inside downloaded articles as well.
 */
export async function readAllOfflineArticleTexts(): Promise<Record<string, string>> {
  if (!isOfflineStorageSupported()) return {};
  try {
    const all = await activeAdapter.getAll();
    const out: Record<string, string> = {};
    for (const record of all) {
      if (!isValidOfflineRecord(record)) continue;
      const cleanParagraphs = record.paragraphs.filter((p): p is string => typeof p === 'string');
      if (cleanParagraphs.length > 0) {
        out[record.link] = cleanParagraphs.join(' ');
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Returns offline storage count, estimated byte footprint, and newest save timestamp.
 */
export async function getOfflineStorageStats(): Promise<OfflineStorageStats> {
  if (!isOfflineStorageSupported()) {
    return { totalCount: 0, manualCount: 0, preloadCount: 0, estimatedBytes: 0, lastSavedAt: null };
  }
  try {
    const all = (await activeAdapter.getAll()).filter(isValidOfflineRecord);
    let manualCount = 0;
    let preloadCount = 0;
    let estimatedBytes = 0;
    let lastSavedAt: number | null = null;
    for (const record of all) {
      if (record.manual) manualCount += 1;
      else preloadCount += 1;
      estimatedBytes += estimateRecordBytes(record);
      if (typeof record.savedAt === 'number' && Number.isFinite(record.savedAt) && record.savedAt > 0) {
        if (lastSavedAt === null || record.savedAt > lastSavedAt) lastSavedAt = record.savedAt;
      }
    }
    return { totalCount: all.length, manualCount, preloadCount, estimatedBytes, lastSavedAt };
  } catch {
    return { totalCount: 0, manualCount: 0, preloadCount: 0, estimatedBytes: 0, lastSavedAt: null };
  }
}

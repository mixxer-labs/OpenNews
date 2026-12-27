import { Capacitor } from '@capacitor/core';
import { safeStorageGetRaw, safeStorageSetRaw } from '../storage/storage.ts';
import { parseStoryPool, type StoryPool } from './poolSchema.ts';

export const STORY_POOL_CACHE_KEY = 'opennews_story_pool_v1';
export const STORY_POOL_ETAG_KEY = 'opennews_story_pool_etag';
export const DEFAULT_STORY_POOL_URL =
  'https://raw.githubusercontent.com/mixxermannipro/OpenNews/pool/pool.json';

export interface StoryPoolEnv {
  VITE_STORY_POOL?: string;
  DEV?: boolean;
}

export function isStoryPoolEnabled(env?: StoryPoolEnv): boolean {
  const source: StoryPoolEnv = env ?? ((import.meta as { env?: StoryPoolEnv }).env ?? {});
  if (source.VITE_STORY_POOL === 'true') return true;
  if (source.VITE_STORY_POOL === 'false') return false;
  return Boolean(source.DEV);
}

function getLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readCachedPool(storage: Storage | null): StoryPool | null {
  const raw = safeStorageGetRaw(STORY_POOL_CACHE_KEY, null, storage);
  if (!raw) return null;
  try {
    return parseStoryPool(JSON.parse(raw));
  } catch {
    return null;
  }
}

export interface LoadStoryPoolOptions {
  enabled?: boolean;
  isNative?: boolean;
  fetchImpl?: typeof fetch;
  storage?: Storage | null;
}

/**
 * Fetches the public StoryPool snapshot using ETag caching and localStorage
 * offline fallback. Returns `null` when disabled or unavailable with no cache
 * so the app seamlessly falls back to subscribed-only feeds.
 */
export async function loadStoryPool(
  signal?: AbortSignal,
  options: LoadStoryPoolOptions = {},
): Promise<StoryPool | null> {
  const enabled = options.enabled ?? isStoryPoolEnabled();
  if (!enabled) return null;

  const storage = options.storage !== undefined ? options.storage : getLocalStorage();
  const cached = readCachedPool(storage);
  const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchImpl) return cached;

  const isNative = options.isNative ?? Capacitor.isNativePlatform();
  const endpoint = isNative ? DEFAULT_STORY_POOL_URL : '/api/pool';
  const headers: Record<string, string> = { Accept: 'application/json' };
  const cachedEtag = safeStorageGetRaw(STORY_POOL_ETAG_KEY, null, storage);
  if (cached && cachedEtag) {
    headers['If-None-Match'] = cachedEtag;
  }

  try {
    const response = await fetchImpl(endpoint, { headers, signal });
    if (response.status === 304 && cached) {
      return cached;
    }
    if (!response.ok) {
      return cached;
    }
    const payload = await response.json();
    const validated = parseStoryPool(payload);
    if (!validated) {
      return cached;
    }
    safeStorageSetRaw(STORY_POOL_CACHE_KEY, JSON.stringify(validated), storage);
    const etag = response.headers.get('etag');
    if (etag) {
      safeStorageSetRaw(STORY_POOL_ETAG_KEY, etag, storage);
    }
    return validated;
  } catch {
    return cached;
  }
}

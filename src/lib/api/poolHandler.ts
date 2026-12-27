import { isSafeClientHttpUrl } from './clientHttpUrl.ts';
import { OPENNEWS_USER_AGENT } from './publisherPolicy.ts';
import { parseStoryPool, type StoryPool } from '../stories/poolSchema.ts';
import type { ApiResult, ApiRuntimeDeps } from './types.ts';

export const DEFAULT_STORY_POOL_URL =
  'https://raw.githubusercontent.com/mixxermannipro/OpenNews/pool/pool.json';
export const POOL_CACHE_TTL_MS = 5 * 60_000;
const MAX_POOL_RESPONSE_BYTES = 2 * 1024 * 1024;

export interface StoryPoolCacheState {
  pool: StoryPool | null;
  etag?: string;
  fetchedAt: number;
}

export function createPoolCache(): StoryPoolCacheState {
  return { pool: null, etag: undefined, fetchedAt: 0 };
}

function etagMatches(headerValue: string | null | undefined, etag: string | undefined): boolean {
  if (!headerValue || !etag) return false;
  const cleanTarget = etag.replace(/^W\//, '').trim();
  return headerValue
    .split(',')
    .map(part => part.replace(/^W\//, '').trim())
    .some(part => part === '*' || part === cleanTarget);
}

function buildPoolResponse(
  pool: StoryPool,
  etag: string | undefined,
  ifNoneMatch: string | null | undefined,
  stale = false,
): ApiResult {
  const headers: Record<string, string> = {
    'Cache-Control': 'public, max-age=300',
  };
  if (etag) headers.ETag = etag;
  if (stale) headers['X-OpenNews-Pool-Stale'] = '1';

  if (etagMatches(ifNoneMatch, etag)) {
    return { status: 304, headers, body: null, kind: 'empty' };
  }
  return { status: 200, headers, body: pool, kind: 'json' };
}

export async function handleStoryPool(
  deps: ApiRuntimeDeps,
  options: {
    cache: StoryPoolCacheState;
    poolUrl?: string;
    ifNoneMatch?: string | null;
    now?: number;
  },
): Promise<ApiResult> {
  const now = options.now ?? Date.now();
  const { cache, ifNoneMatch } = options;
  const targetUrl = (options.poolUrl || DEFAULT_STORY_POOL_URL).trim();

  if (!isSafeClientHttpUrl(targetUrl)) {
    return {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
      body: { error: 'Story-Pool-Adresse ist ungültig konfiguriert.' },
      kind: 'json',
    };
  }

  if (cache.pool && now - cache.fetchedAt < POOL_CACHE_TTL_MS) {
    return buildPoolResponse(cache.pool, cache.etag, ifNoneMatch);
  }

  try {
    const headers: Record<string, string> = {
      'User-Agent': OPENNEWS_USER_AGENT,
      Accept: 'application/json',
    };
    if (cache.pool && cache.etag) {
      headers['If-None-Match'] = cache.etag;
    }

    const response = await deps.fetchPublic(targetUrl, {
      headers,
      httpsOnly: true,
    });

    if (response.status === 304 && cache.pool) {
      cache.fetchedAt = now;
      cache.etag = response.headers.get('etag') ?? cache.etag;
      return buildPoolResponse(cache.pool, cache.etag, ifNoneMatch);
    }

    if (!response.ok) {
      if (cache.pool) {
        return buildPoolResponse(cache.pool, cache.etag, ifNoneMatch, true);
      }
      return {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
        body: { error: 'Story-Pool derzeit nicht erreichbar.' },
        kind: 'json',
      };
    }

    const rawText = await deps.readPublicText(response, MAX_POOL_RESPONSE_BYTES);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      if (cache.pool) {
        return buildPoolResponse(cache.pool, cache.etag, ifNoneMatch, true);
      }
      return {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
        body: { error: 'Story-Pool enthält ungültiges JSON.' },
        kind: 'json',
      };
    }

    const validated = parseStoryPool(parsedJson);
    if (!validated) {
      if (cache.pool) {
        return buildPoolResponse(cache.pool, cache.etag, ifNoneMatch, true);
      }
      return {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
        body: { error: 'Story-Pool entspricht nicht dem erwarteten Schema.' },
        kind: 'json',
      };
    }

    cache.pool = validated;
    cache.etag = response.headers.get('etag') ?? undefined;
    cache.fetchedAt = now;
    return buildPoolResponse(cache.pool, cache.etag, ifNoneMatch);
  } catch {
    if (cache.pool) {
      return buildPoolResponse(cache.pool, cache.etag, ifNoneMatch, true);
    }
    return {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
      body: { error: 'Story-Pool derzeit nicht erreichbar.' },
      kind: 'json',
    };
  }
}

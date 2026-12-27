import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { StoryPool } from './poolSchema.ts';
import {
  isStoryPoolEnabled,
  loadStoryPool,
  STORY_POOL_CACHE_KEY,
  STORY_POOL_ETAG_KEY,
} from './poolClient.ts';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const VALID_POOL: StoryPool = {
  version: 1,
  generatedAt: '2026-12-27T08:00:00.000Z',
  stories: [
    {
      id: 'story-1',
      firstSeenAt: '2026-12-27T07:00:00.000Z',
      updatedAt: '2026-12-27T07:30:00.000Z',
      category: 'politics',
      languages: ['de'],
      regions: ['DE'],
      reports: [
        {
          sourceId: 'tagesschau',
          title: 'Bundestag beschließt Gesetz',
          url: 'https://www.tagesschau.de/gesetz-100.html',
          publishedAt: '2026-12-27T07:30:00.000Z',
          paywalled: false,
        },
      ],
    },
  ],
};

describe('poolClient', () => {
  it('resolves feature flag ON in dev, OFF in prod, and respects explicit overrides', () => {
    assert.equal(isStoryPoolEnabled({ VITE_STORY_POOL: 'true', DEV: false }), true);
    assert.equal(isStoryPoolEnabled({ VITE_STORY_POOL: 'false', DEV: true }), false);
    assert.equal(isStoryPoolEnabled({ DEV: true }), true);
    assert.equal(isStoryPoolEnabled({ DEV: false }), false);
  });

  it('returns null without fetching when feature flag is disabled', async () => {
    let called = false;
    const pool = await loadStoryPool(undefined, {
      enabled: false,
      storage: createMemoryStorage(),
      fetchImpl: async () => {
        called = true;
        return new Response(JSON.stringify(VALID_POOL), { status: 200 });
      },
    });
    assert.equal(pool, null);
    assert.equal(called, false);
  });

  it('fetches, validates, caches with ETag, handles 304, and falls back to cached pool offline', async () => {
    const storage = createMemoryStorage();
    const seenIfNoneMatch: Array<string | null> = [];
    const seenUrls: string[] = [];
    let mode: 'ok' | '304' | 'offline' | 'bad' = 'ok';

    const fetchImpl: typeof fetch = async (input, init) => {
      seenUrls.push(String(input));
      seenIfNoneMatch.push(new Headers(init?.headers).get('if-none-match'));
      if (mode === 'offline') throw new Error('offline');
      if (mode === '304') return new Response(null, { status: 304, headers: { etag: '"etag-1"' } });
      if (mode === 'bad') return new Response(JSON.stringify({ invalid: true }), { status: 200 });
      return new Response(JSON.stringify(VALID_POOL), { status: 200, headers: { etag: '"etag-1"' } });
    };

    // Initial fetch stores snapshot & ETag
    const first = await loadStoryPool(undefined, { enabled: true, storage, fetchImpl, isNative: false });
    assert.deepEqual(first, VALID_POOL);
    assert.equal(seenUrls[0], '/api/pool');
    assert.equal(storage.getItem(STORY_POOL_ETAG_KEY), '"etag-1"');
    assert.ok(storage.getItem(STORY_POOL_CACHE_KEY));

    // 304 sends cached ETag and returns cached pool
    mode = '304';
    const notMod = await loadStoryPool(undefined, { enabled: true, storage, fetchImpl, isNative: false });
    assert.deepEqual(notMod, VALID_POOL);
    assert.equal(seenIfNoneMatch[1], '"etag-1"');

    // Offline falls back to cached pool
    mode = 'offline';
    const offline = await loadStoryPool(undefined, { enabled: true, storage, fetchImpl, isNative: false });
    assert.deepEqual(offline, VALID_POOL);

    // Invalid payload falls back to cached pool
    mode = 'bad';
    const bad = await loadStoryPool(undefined, { enabled: true, storage, fetchImpl, isNative: false });
    assert.deepEqual(bad, VALID_POOL);
  });

  it('uses direct GitHub URL on native Android and returns null offline with empty cache', async () => {
    const seenUrls: string[] = [];
    const pool = await loadStoryPool(undefined, {
      enabled: true,
      isNative: true,
      storage: createMemoryStorage(),
      fetchImpl: async (input) => {
        seenUrls.push(String(input));
        throw new Error('offline');
      },
    });
    assert.equal(pool, null);
    assert.equal(seenUrls[0], 'https://raw.githubusercontent.com/mixxermannipro/OpenNews/pool/pool.json');
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getOfflineStorageStats,
  listOfflineArticleLinks,
  MAX_MANUAL_OFFLINE_ARTICLES,
  MAX_OFFLINE_IMAGE_BYTES,
  MAX_PRELOAD_OFFLINE_ARTICLES,
  MAX_PRELOAD_OFFLINE_BYTES,
  pruneOfflinePreloadsForQuota,
  readAllOfflineArticleTexts,
  readOfflineArticle,
  removeOfflineArticle,
  setNativeImageFetcherForTests,
  setOfflineStoreAdapterForTests,
  setProtectedOfflineLinks,
  storeOfflineArticle,
  type OfflineArticleRecord,
  type OfflineStoreAdapter,
} from './offlineArticle.ts';
import { recoverStorageSpace } from '../storage/storage.ts';

function createMemoryAdapter(): OfflineStoreAdapter & { map: Map<string, OfflineArticleRecord> } {
  const map = new Map<string, OfflineArticleRecord>();
  return {
    map,
    async get(link) {
      return map.get(link);
    },
    async put(record) {
      map.set(record.link, record);
    },
    async delete(link) {
      map.delete(link);
    },
    async getAll() {
      return [...map.values()];
    },
  };
}

test('storeOfflineArticle and readOfflineArticle round-trip text and CORS hero image blobs', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), {
      status: 200,
      headers: { 'content-type': 'image/jpeg' },
    })) as typeof fetch;

  try {
    const hasImage = await storeOfflineArticle(
      'https://publisher.example.org/story-1',
      ['Absatz eins.', 'Absatz zwei.'],
      [0],
      'https://cdn.example.org/hero.jpg',
      { manual: true, now: 1000 },
    );
    assert.equal(hasImage, true);

    const loaded = await readOfflineArticle('https://publisher.example.org/story-1');
    assert.ok(loaded);
    assert.deepEqual(loaded.paragraphs, ['Absatz eins.', 'Absatz zwei.']);
    assert.deepEqual(loaded.headingIndexes, [0]);
    assert.equal(loaded.manual, true);
    assert.equal(loaded.image?.size, 4);

    await removeOfflineArticle('https://publisher.example.org/story-1');
    assert.equal(await readOfflineArticle('https://publisher.example.org/story-1'), undefined);
  } finally {
    globalThis.fetch = originalFetch;
    setOfflineStoreAdapterForTests(null);
  }
});

test('background preloads never evict manually saved offline articles and respect preload budget', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);

  try {
    // Save 3 manual articles first
    for (let i = 0; i < 3; i++) {
      await storeOfflineArticle(`https://example.org/manual-${i}`, [`Manual ${i}`], [], undefined, {
        manual: true,
        now: 100 + i,
      });
    }

    // Fill well past MAX_PRELOAD_OFFLINE_ARTICLES with background preloads
    for (let i = 0; i < MAX_PRELOAD_OFFLINE_ARTICLES + 10; i++) {
      await storeOfflineArticle(`https://example.org/preload-${i}`, [`Preload ${i}`], [], undefined, {
        manual: false,
        now: 1000 + i,
      });
    }

    // All 3 manual saves must still exist
    for (let i = 0; i < 3; i++) {
      const saved = await readOfflineArticle(`https://example.org/manual-${i}`);
      assert.ok(saved, `Manual article ${i} must not be evicted by preloads`);
      assert.equal(saved.manual, true);
    }

    // Preload count must be capped at MAX_PRELOAD_OFFLINE_ARTICLES, keeping the newest ones
    const preloads = [...adapter.map.values()].filter(r => !r.manual);
    assert.equal(preloads.length, MAX_PRELOAD_OFFLINE_ARTICLES);
    assert.equal(await readOfflineArticle('https://example.org/preload-0'), undefined);
    assert.ok(await readOfflineArticle(`https://example.org/preload-${MAX_PRELOAD_OFFLINE_ARTICLES + 9}`));
    assert.ok(MAX_MANUAL_OFFLINE_ARTICLES >= 50);
  } finally {
    setOfflineStoreAdapterForTests(null);
  }
});

test('degrades gracefully to text-only when image fetch fails or exceeds 2 MB limit', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);
  const originalFetch = globalThis.fetch;

  try {
    globalThis.fetch = (async () => {
      throw new TypeError('CORS blocked');
    }) as typeof fetch;

    const failedImg = await storeOfflineArticle(
      'https://example.org/cors-fail',
      ['Text bleibt lesbar.'],
      [],
      'https://blocked-cdn.example.org/img.png',
      { manual: true },
    );
    assert.equal(failedImg, false);
    const loaded = await readOfflineArticle('https://example.org/cors-fail');
    assert.deepEqual(loaded?.paragraphs, ['Text bleibt lesbar.']);
    assert.equal(loaded?.image, undefined);

    // Oversized image is rejected without failing the text save
    globalThis.fetch = (async () =>
      new Response(new Uint8Array(MAX_OFFLINE_IMAGE_BYTES + 16), {
        status: 200,
        headers: { 'content-type': 'image/webp' },
      })) as typeof fetch;

    const hugeImg = await storeOfflineArticle(
      'https://example.org/huge-img',
      ['Text trotz großem Bild.'],
      [],
      'https://cdn.example.org/huge.webp',
      { manual: true },
    );
    assert.equal(hugeImg, false);
    assert.ok(await readOfflineArticle('https://example.org/huge-img'));
  } finally {
    globalThis.fetch = originalFetch;
    setOfflineStoreAdapterForTests(null);
  }
});

test('blocks private, loopback, link-local, and local image URLs and routes native fetches through SafeFetch', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);
  const originalFetch = globalThis.fetch;
  let webFetchCalls = 0;
  let nativeCalls = 0;

  globalThis.fetch = (async () => {
    webFetchCalls++;
    throw new Error('Must not be called');
  }) as typeof fetch;

  setNativeImageFetcherForTests(async ({ url, maxBytes }) => {
    nativeCalls++;
    assert.equal(maxBytes, MAX_OFFLINE_IMAGE_BYTES);
    if (url.endsWith('/svg.svg')) {
      return { data: Buffer.from('<svg/>').toString('base64'), contentType: 'image/svg+xml' };
    }
    if (url.endsWith('/fail.jpg')) {
      throw new Error('Blocked by SafeHttp');
    }
    return { data: Buffer.from([1, 2, 3, 4]).toString('base64'), contentType: 'image/png; charset=binary' };
  });

  try {
    const unsafeUrls = [
      'http://127.0.0.1/internal.jpg',
      'http://192.168.1.50/nas.png',
      'http://169.254.169.254/latest/meta-data',
      'https://printer.local/logo.png',
      'https://user:pass@cdn.example.org/secret.png',
    ];
    for (const [idx, badUrl] of unsafeUrls.entries()) {
      const hasImg = await storeOfflineArticle(
        `https://example.org/unsafe-${idx}`,
        ['Sicherer Text.'],
        [],
        badUrl,
        { manual: true },
      );
      assert.equal(hasImg, false);
    }
    assert.equal(webFetchCalls, 0);
    assert.equal(nativeCalls, 0);

    // Valid public URL uses SafeFetch native hook
    const okImg = await storeOfflineArticle(
      'https://example.org/native-ok',
      ['Nativer Artikel.'],
      [],
      'https://cdn.example.org/photo.png',
      { manual: true },
    );
    assert.equal(okImg, true);
    assert.equal(nativeCalls, 1);
    const saved = await readOfflineArticle('https://example.org/native-ok');
    assert.equal(saved?.image?.size, 4);
    assert.equal(saved?.image?.type, 'image/png');

    // Disallowed MIME (SVG) or native error degrades cleanly to text-only
    const svgImg = await storeOfflineArticle(
      'https://example.org/native-svg',
      ['Text bleibt.'],
      [],
      'https://cdn.example.org/svg.svg',
      { manual: true },
    );
    assert.equal(svgImg, false);

    const errImg = await storeOfflineArticle(
      'https://example.org/native-err',
      ['Text bleibt.'],
      [],
      'https://cdn.example.org/fail.jpg',
      { manual: true },
    );
    assert.equal(errImg, false);
    assert.equal(webFetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    setNativeImageFetcherForTests(null);
    setOfflineStoreAdapterForTests(null);
  }
});

test('enforces byte budget for preloaded articles via LRU order while preserving protected bookmarks', async () => {
  const adapter = createMemoryAdapter();
  setOfflineStoreAdapterForTests(adapter);
  const originalFetch = globalThis.fetch;
  // ~1.5 MB valid image blob per article so 15 preloads exceed 20 MB budget
  const blobBytes = new Uint8Array(Math.floor(MAX_PRELOAD_OFFLINE_BYTES / 12));
  globalThis.fetch = (async () =>
    new Response(blobBytes, {
      status: 200,
      headers: { 'content-type': 'image/jpeg' },
    })) as typeof fetch;
  setNativeImageFetcherForTests(async () => ({
    data: Buffer.from(blobBytes).toString('base64'),
    contentType: 'image/jpeg',
  }));

  try {
    // Store one preloaded article that is also bookmarked (protected)
    await storeOfflineArticle('https://example.org/bookmarked', ['Gespeichert'], [], 'https://cdn.example.org/b.jpg', {
      manual: false,
      now: 1,
      protectedLinks: new Set(['https://example.org/bookmarked']),
    });
    // Store an older preloaded article, then touch it via readOfflineArticle later
    await storeOfflineArticle('https://example.org/lru-kept', ['Oft gelesen'], [], 'https://cdn.example.org/k.jpg', {
      manual: false,
      now: 10,
      lastAccessedAt: 10,
    });
    await storeOfflineArticle('https://example.org/lru-evicted', ['Nicht gelesen'], [], 'https://cdn.example.org/e.jpg', {
      manual: false,
      now: 20,
      lastAccessedAt: 20,
    });
    // Simulate recent access on lru-kept
    const rec = adapter.map.get('https://example.org/lru-kept');
    if (rec) rec.lastAccessedAt = 999999;

    for (let i = 0; i < 13; i++) {
      await storeOfflineArticle(`https://example.org/fill-${i}`, [`Fill ${i}`], [], `https://cdn.example.org/f-${i}.jpg`, {
        manual: false,
        now: 100 + i,
        protectedLinks: new Set(['https://example.org/bookmarked']),
      });
    }

    const stats = await getOfflineStorageStats();
    assert.ok(stats.estimatedBytes <= MAX_PRELOAD_OFFLINE_BYTES + blobBytes.byteLength);
    assert.ok(await readOfflineArticle('https://example.org/bookmarked'), 'Protected bookmarked link must survive');
    assert.ok(await readOfflineArticle('https://example.org/lru-kept'), 'Recently accessed preload must survive LRU eviction');
    assert.equal(await readOfflineArticle('https://example.org/lru-evicted'), undefined, 'Stale preload must be evicted');
  } finally {
    globalThis.fetch = originalFetch;
    setNativeImageFetcherForTests(null);
    setOfflineStoreAdapterForTests(null);
  }
});

test('recovers from QuotaExceededError by pruning preloads and retrying text-only', async () => {
  const map = new Map<string, OfflineArticleRecord>();
  let failPutCount = 1;
  const adapter: OfflineStoreAdapter = {
    async get(link) { return map.get(link); },
    async put(record) {
      if (failPutCount > 0) {
        failPutCount--;
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(record.link, record);
    },
    async delete(link) { map.delete(link); },
    async getAll() { return [...map.values()]; },
  };
  setOfflineStoreAdapterForTests(adapter);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(new Uint8Array([1, 2, 3, 4]), {
      status: 200,
      headers: { 'content-type': 'image/png' },
    })) as typeof fetch;

  try {
    map.set('https://example.org/old-preload', {
      link: 'https://example.org/old-preload',
      paragraphs: ['Alt'],
      headingIndexes: [],
      manual: false,
      savedAt: 1,
    });
    map.set('https://example.org/manual-keep', {
      link: 'https://example.org/manual-keep',
      paragraphs: ['Manuell'],
      headingIndexes: [],
      manual: true,
      savedAt: 2,
    });

    const hasImage = await storeOfflineArticle(
      'https://example.org/new-story',
      ['Wichtiger Text'],
      [],
      'https://cdn.example.org/hero.png',
      { manual: true, now: 100 },
    );
    assert.equal(hasImage, true);
    assert.ok(map.has('https://example.org/new-story'));
    assert.ok(map.has('https://example.org/manual-keep'));
    assert.equal(map.has('https://example.org/old-preload'), false);

    // Explicit quota recovery handler prunes preloads while preserving manual saves AND protected preloads
    map.set('https://example.org/preload-extra', {
      link: 'https://example.org/preload-extra',
      paragraphs: ['Extra'],
      headingIndexes: [],
      manual: false,
      savedAt: 50,
    });
    map.set('https://example.org/preload-bookmarked', {
      link: 'https://example.org/preload-bookmarked',
      paragraphs: ['Lesezeichen'],
      headingIndexes: [],
      manual: false,
      savedAt: 51,
    });
    setProtectedOfflineLinks(new Set(['https://example.org/preload-bookmarked']));
    const origIdb = (globalThis as { indexedDB?: unknown }).indexedDB;
    (globalThis as { indexedDB?: unknown }).indexedDB = {};
    try {
      recoverStorageSpace(null);
      await new Promise(resolve => setTimeout(resolve, 10));
    } finally {
      (globalThis as { indexedDB?: unknown }).indexedDB = origIdb;
    }
    assert.ok(map.has('https://example.org/manual-keep'));
    assert.ok(map.has('https://example.org/preload-bookmarked'), 'Protected auto-preloaded bookmark must survive recoverStorageSpace');
    assert.equal(map.has('https://example.org/preload-extra'), false);

    // Direct call also respects registered activeProtectedLinks
    map.set('https://example.org/preload-extra-2', {
      link: 'https://example.org/preload-extra-2',
      paragraphs: ['Extra 2'],
      headingIndexes: [],
      manual: false,
      savedAt: 52,
    });
    const removed = await pruneOfflinePreloadsForQuota();
    assert.ok(removed >= 1);
    assert.ok(map.has('https://example.org/manual-keep'));
    assert.ok(map.has('https://example.org/preload-bookmarked'));
    assert.equal(map.has('https://example.org/preload-extra-2'), false);

    // Permanent quota failure with image degrades to text-only retry
    failPutCount = 1;
    const quotaTextOnlyAdapter: OfflineStoreAdapter = {
      ...adapter,
      async put(record) {
        if (record.image) {
          const err = new Error('QuotaExceededError');
          err.name = 'QuotaExceededError';
          throw err;
        }
        map.set(record.link, record);
      },
    };
    setOfflineStoreAdapterForTests(quotaTextOnlyAdapter);
    const savedImage = await storeOfflineArticle(
      'https://example.org/text-fallback',
      ['Nur Text gespeichert'],
      [],
      'https://cdn.example.org/hero.png',
      { manual: true, now: 200 },
    );
    assert.equal(savedImage, false);
    assert.deepEqual((await readOfflineArticle('https://example.org/text-fallback'))?.paragraphs, ['Nur Text gespeichert']);
  } finally {
    globalThis.fetch = originalFetch;
    setProtectedOfflineLinks(new Set());
    setOfflineStoreAdapterForTests(null);
  }
});

test('handles corrupted offline IndexedDB records gracefully and cleans IMAGE_CACHE on delete', async () => {
  const deletedCacheKeys: string[] = [];
  const originalCaches = (globalThis as { caches?: CacheStorage }).caches;
  (globalThis as { caches?: CacheStorage }).caches = {
    async open() {
      return {
        async delete(req: RequestInfo | URL) {
          deletedCacheKeys.push(String(req));
          return true;
        },
        async match() { return undefined; },
        async put() {},
      } as unknown as Cache;
    },
  } as unknown as CacheStorage;

  const adapter = createMemoryAdapter();
  adapter.map.set('corrupt-1', { link: '', paragraphs: 'not-an-array' } as unknown as OfflineArticleRecord);
  adapter.map.set('https://example.org/valid', {
    link: 'https://example.org/valid',
    paragraphs: ['Gültiger Text'],
    headingIndexes: [],
    manual: true,
    savedAt: 500,
    imageUrl: 'https://cdn.example.org/valid.jpg',
  });
  setOfflineStoreAdapterForTests(adapter);

  try {
    const links = await listOfflineArticleLinks();
    assert.deepEqual(links, ['https://example.org/valid']);

    const texts = await readAllOfflineArticleTexts();
    assert.deepEqual(texts, { 'https://example.org/valid': 'Gültiger Text' });

    const stats = await getOfflineStorageStats();
    assert.equal(stats.totalCount, 1);
    assert.equal(stats.manualCount, 1);
    assert.equal(stats.lastSavedAt, 500);

    await removeOfflineArticle('https://example.org/valid');
    assert.ok(deletedCacheKeys.includes('https://cdn.example.org/valid.jpg'));
  } finally {
    (globalThis as { caches?: CacheStorage }).caches = originalCaches;
    setOfflineStoreAdapterForTests(null);
  }
});

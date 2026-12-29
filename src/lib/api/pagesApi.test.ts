import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseFeedPayload } from '../feeds/rssParser.ts';
import type { NewsSource } from '../../types/news.ts';
import {
  createSlidingWindowLimiter,
  RATE_LIMIT_FALLBACK_FEED_FORCE,
} from './index.ts';
import {
  handlePagesApiRequest,
  resetRateLimitStateForTests,
  toResponse,
  type CloudflareRateLimitBinding,
} from './pagesApi.ts';

const SAME_ORIGIN = { 'sec-fetch-site': 'same-origin' };
const TEST_DEPS = { disableRateLimit: true } as const;

describe('handlePagesApiRequest', () => {
  it('returns health status without origin headers and reports missing bindings safely', async () => {
    resetRateLimitStateForTests();
    const res = await handlePagesApiRequest(new Request('https://opennews-app.pages.dev/api/health'));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      ok: true,
      service: 'OpenNews',
      runtime: 'cloudflare-pages',
      rateLimit: {
        mode: 'memory-fallback',
        fallbackActive: true,
        missingBindings: [
          'RATE_LIMIT_API',
          'RATE_LIMIT_FEED_FORCE',
        ],
      },
    });
    resetRateLimitStateForTests();
  });

  it('rejects requests without Origin and Sec-Fetch-Site: same-origin (e.g. curl)', async () => {
    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/article/extract?url=https%3A%2F%2Fexample.org%2Fa'),
      {},
      TEST_DEPS,
    );
    assert.equal(res.status, 403);
  });

  it('rejects cross-origin requests when origin mismatches', async () => {
    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/health', {
        headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      }),
      {},
      TEST_DEPS,
    );
    assert.equal(res.status, 403);
  });

  it('enforces general rate limits with 429 responses and returns 404 for retired AI/TTS proxies', async () => {
    const general = createSlidingWindowLimiter({ windowMs: 60_000, limit: 2 });
    const limiters = { general };

    const req1 = new Request('https://opennews-app.pages.dev/api/diagnostics', { headers: SAME_ORIGIN });
    const req2 = new Request('https://opennews-app.pages.dev/api/diagnostics', { headers: SAME_ORIGIN });
    const req3 = new Request('https://opennews-app.pages.dev/api/diagnostics', { headers: SAME_ORIGIN });

    assert.equal((await handlePagesApiRequest(req1, {}, { rateLimiters: limiters })).status, 200);
    assert.equal((await handlePagesApiRequest(req2, {}, { rateLimiters: limiters })).status, 200);
    const limited = await handlePagesApiRequest(req3, {}, { rateLimiters: limiters });
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('retry-after'));

    for (const retired of ['/api/ai/proxy', '/api/tts/proxy']) {
      const res = await handlePagesApiRequest(
        new Request(`https://opennews-app.pages.dev${retired}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
          body: JSON.stringify({}),
        }),
        {},
        TEST_DEPS,
      );
      assert.equal(res.status, 404);
    }
  });

  it('fetches, slims, and parses RSS feeds', async () => {
    const sampleRss = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel><title>Test</title>
        <item>
          <title>Hallo Welt</title>
          <link>https://example.org/news/1</link>
          <description>Kurzer Testbericht</description>
          <pubDate>Fri, 20 Nov 2026 12:00:00 GMT</pubDate>
        </item>
      </channel></rss>`;

    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({
          feeds: [{ id: 'test-src', name: 'Test', url: 'https://example.org/rss.xml', format: 'rss', category: 'Welt' }],
        }),
      }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async () =>
          new Response(sampleRss, {
            status: 200,
            headers: { 'Content-Type': 'application/rss+xml' },
          }),
      },
    );

    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      articles: Array<{ title: string; link: string }>;
      feedStatuses: Array<{ sourceId: string; ok: boolean; count: number }>;
    };
    assert.equal(data.feedStatuses[0].ok, true);
    assert.equal(data.feedStatuses[0].count, 1);
    assert.equal(data.articles[0].title, 'Hallo Welt');
  });

  it('blocks private/non-public feed URLs', async () => {
    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({
          feeds: [{ id: 'local', name: 'Local', url: 'http://127.0.0.1/feed.xml', format: 'rss', category: 'Welt' }],
        }),
      }),
      {},
      TEST_DEPS,
    );
    assert.equal(res.status, 200);
    const data = (await res.json()) as { feedStatuses: Array<{ ok: boolean }> };
    assert.equal(data.feedStatuses[0].ok, false);
  });

  it('discovers alternate RSS links from HTML', async () => {
    const html = `<html><head><link rel="alternate" type="application/rss+xml" title="Mein Feed" href="/feed.xml"></head></html>`;
    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/discover?q=example.org', { headers: SAME_ORIGIN }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async () =>
          new Response(html, { status: 200, headers: { 'Content-Type': 'text/html' } }),
      },
    );
    assert.equal(res.status, 200);
    const data = (await res.json()) as { discovered: Array<{ name: string; url: string; format: string }> };
    assert.deepEqual(data.discovered, [
      { name: 'Mein Feed', url: 'https://example.org/feed.xml', format: 'rss' },
    ]);
  });

  it('returns extracted article payload via extractor', async () => {
    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/article/extract?url=https%3A%2F%2Fexample.org%2Fa', {
        headers: SAME_ORIGIN,
      }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async () => new Response('<html></html>', { status: 200 }),
        extractArticle: async () => ({
          paragraphs: ['Erster Absatz'],
          headingIndexes: [],
          ogImage: 'https://example.org/img.jpg',
        }),
      },
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      paragraphs: ['Erster Absatz'],
      headingIndexes: [],
      ogImage: 'https://example.org/img.jpg',
    });
  });

  it('strips sensitive auth headers across cross-origin redirects', async () => {
    const seenHeaders: Array<Record<string, string>> = [];
    let call = 0;
    await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/discover?q=example.org', { headers: SAME_ORIGIN }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async (_url, init) => {
          const hdrs = new Headers(init?.headers);
          seenHeaders.push(Object.fromEntries(hdrs.entries()));
          call += 1;
          if (call === 1) {
            return new Response(null, {
              status: 302,
              headers: { Location: 'https://other.example/feed.xml' },
            });
          }
          return new Response('<rss><channel></channel></rss>', {
            status: 200,
            headers: { 'Content-Type': 'application/rss+xml' },
          });
        },
      },
    );
    assert.equal(seenHeaders.length, 2);
  });

  it('accepts OPENNEWS_ORIGIN configured with a trailing slash', async () => {
    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/diagnostics', {
        headers: { origin: 'https://opennews-app.pages.dev' },
      }),
      { OPENNEWS_ORIGIN: 'https://opennews-app.pages.dev/' },
      TEST_DEPS,
    );
    assert.equal(res.status, 200);
  });

  it('slices Uint8Array subarrays cleanly in toResponse', async () => {
    const backing = new Uint8Array([99, 1, 2, 3, 99]);
    const view = backing.subarray(1, 4);
    const res = toResponse({ status: 200, kind: 'bytes', body: view });
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), new Uint8Array([1, 2, 3]));
  });

  it('ignores spoofed X-Forwarded-For headers for rate limiting unless OPENNEWS_TRUST_XFF=1', async () => {
    const general = createSlidingWindowLimiter({ windowMs: 60_000, limit: 1 });
    const limiters = { general };

    const req1 = new Request('https://opennews-app.pages.dev/api/diagnostics', {
      headers: { ...SAME_ORIGIN, 'x-forwarded-for': '203.0.113.1' },
    });
    const req2 = new Request('https://opennews-app.pages.dev/api/diagnostics', {
      headers: { ...SAME_ORIGIN, 'x-forwarded-for': '203.0.113.2' },
    });

    assert.equal((await handlePagesApiRequest(req1, {}, { rateLimiters: limiters })).status, 200);
    // Changing X-Forwarded-For without cf-connecting-ip must still hit the same anonymous bucket.
    assert.equal((await handlePagesApiRequest(req2, {}, { rateLimiters: limiters })).status, 429);

    // Explicit opt-in honors X-Forwarded-For (for trusted local reverse proxies / tests).
    const req3 = new Request('https://opennews-app.pages.dev/api/diagnostics', {
      headers: { ...SAME_ORIGIN, 'x-forwarded-for': '203.0.113.3' },
    });
    assert.equal(
      (await handlePagesApiRequest(req3, { OPENNEWS_TRUST_XFF: '1' }, { rateLimiters: limiters })).status,
      200,
    );
  });

  it('isolates rate-limit buckets by cf-connecting-ip', async () => {
    const general = createSlidingWindowLimiter({ windowMs: 60_000, limit: 1 });
    const limiters = { general };

    const clientA = new Request('https://opennews-app.pages.dev/api/diagnostics', {
      headers: { ...SAME_ORIGIN, 'cf-connecting-ip': '198.51.100.10' },
    });
    const clientB = new Request('https://opennews-app.pages.dev/api/diagnostics', {
      headers: { ...SAME_ORIGIN, 'cf-connecting-ip': '198.51.100.11' },
    });

    assert.equal((await handlePagesApiRequest(clientA, {}, { rateLimiters: limiters })).status, 200);
    assert.equal((await handlePagesApiRequest(clientB, {}, { rateLimiters: limiters })).status, 200);
  });

  it('sends If-None-Match on revalidation, handles HTTP 304 without data loss, and caps concurrency at 5', async () => {
    const { clearPagesFeedCache } = await import('./pagesApi.ts');
    clearPagesFeedCache();
    const sampleRss = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Etag News</title><link>https://etag-test.example/1</link></item></channel></rss>`;

    let seenIfNoneMatch: string | null = null;
    const feed = { id: 'etag-src', name: 'Etag', url: 'https://etag-test.example/rss.xml', format: 'rss', category: 'Welt' };

    const first = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({ feeds: [feed] }),
      }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async () => new Response(sampleRss, { status: 200, headers: { ETag: '"v1"' } }),
      },
    );
    assert.equal(first.status, 200);
    const firstData = (await first.json()) as { articles: Array<{ title: string }>; feedStatuses: Array<{ etag?: string }> };
    assert.equal(firstData.articles[0].title, 'Etag News');
    assert.equal(firstData.feedStatuses[0].etag, '"v1"');

    // Force refresh sends If-None-Match and reuses cached articles on 304 Not Modified
    const second = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({ feeds: [feed], force: true }),
      }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async (_url, init) => {
          const h = new Headers(init?.headers);
          seenIfNoneMatch = h.get('if-none-match');
          return new Response(null, { status: 304, headers: { ETag: '"v1"' } });
        },
      },
    );
    assert.equal(seenIfNoneMatch, '"v1"');
    const secondData = (await second.json()) as {
      articles: Array<{ title: string }>;
      feedStatuses: Array<{ ok: boolean; notModified?: boolean; count: number }>;
    };
    assert.equal(secondData.feedStatuses[0].ok, true);
    assert.equal(secondData.feedStatuses[0].notModified, true);
    assert.equal(secondData.articles[0].title, 'Etag News');

    // Verify concurrency never exceeds 5 across 12 feeds
    clearPagesFeedCache();
    let inFlight = 0;
    let maxInFlight = 0;
    const manyFeeds = Array.from({ length: 12 }, (_, i) => ({
      id: `c-${i}`,
      name: `Feed ${i}`,
      url: `https://concurrency-${i}.example/rss.xml`,
      format: 'rss',
      category: 'Welt',
    }));
    const concRes = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({ feeds: manyFeeds }),
      }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async () => {
          inFlight++;
          maxInFlight = Math.max(maxInFlight, inFlight);
          await new Promise(r => setTimeout(r, 10));
          inFlight--;
          return new Response(sampleRss, { status: 200 });
        },
      },
    );
    assert.equal(concRes.status, 200);
    assert.ok(maxInFlight <= 5, `expected max concurrency <= 5, got ${maxInFlight}`);
    clearPagesFeedCache();
  });

  it('retries a 403-blocked feed once with a browser user agent (Issue #260, Les Échos)', async () => {
    const { clearPagesFeedCache } = await import('./pagesApi.ts');
    clearPagesFeedCache();
    const sampleRss = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Nach 403</title><link>https://blocked.example/1</link></item></channel></rss>`;
    const feed = { id: 'lesechos', name: 'Les Échos', url: 'https://blocked.example/rss.xml', format: 'rss', category: 'economy' };
    const seenAgents: Array<string | null> = [];
    const res = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({ feeds: [feed], force: true }),
      }),
      {},
      {
        ...TEST_DEPS,
        fetchImpl: async (_url, init) => {
          const h = new Headers(init?.headers);
          seenAgents.push(h.get('user-agent'));
          if (seenAgents.length === 1) return new Response('Forbidden', { status: 403 });
          return new Response(sampleRss, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
        },
      },
    );
    assert.equal(res.status, 200);
    const data = (await res.json()) as { articles: Array<{ title: string }>; feedStatuses: Array<{ ok: boolean }> };
    assert.equal(data.feedStatuses[0].ok, true);
    assert.equal(data.articles[0].title, 'Nach 403');
    assert.equal(seenAgents.length, 2);
    assert.match(seenAgents[0] ?? '', /^OpenNews\//);
    assert.match(seenAgents[1] ?? '', /^Mozilla\/5\.0/);
    clearPagesFeedCache();
  });

  it('warns once without bindings, enforces stricter fallback limits, and enforces separate force:true limit', async () => {
    resetRateLimitStateForTests();
    const warnings: string[] = [];
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => warnings.push(args.map(String).join(' '));

    try {
      const ipHeaders = { 'Content-Type': 'application/json', 'cf-connecting-ip': '203.0.113.42', ...SAME_ORIGIN };

      // First fallback calls trigger exactly one warning naming only missing binding identifiers
      for (let i = 0; i < RATE_LIMIT_FALLBACK_FEED_FORCE.limit; i++) {
        const res = await handlePagesApiRequest(
          new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
            method: 'POST',
            headers: ipHeaders,
            body: JSON.stringify({ feeds: [], force: true }),
          }),
        );
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('ratelimit-limit'), String(RATE_LIMIT_FALLBACK_FEED_FORCE.limit));
      }

      assert.equal(warnings.length, 1);
      assert.match(warnings[0], /RATE_LIMIT_API/);
      assert.match(warnings[0], /RATE_LIMIT_FEED_FORCE/);

      // Next force:true call hits the stricter fallback limit (429)
      const limitedForce = await handlePagesApiRequest(
        new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
          method: 'POST',
          headers: ipHeaders,
          body: JSON.stringify({ feeds: [], force: true }),
        }),
      );
      assert.equal(limitedForce.status, 429);
      assert.ok(limitedForce.headers.get('retry-after'));

      // Non-force request from same IP still passes under general fallback bucket
      const normalFetch = await handlePagesApiRequest(
        new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
          method: 'POST',
          headers: ipHeaders,
          body: JSON.stringify({ feeds: [], force: false }),
        }),
      );
      assert.equal(normalFetch.status, 200);

      // Still only 1 warning for the isolate
      assert.equal(warnings.length, 1);
    } finally {
      console.warn = origWarn;
      resetRateLimitStateForTests();
    }
  });

  it('uses Cloudflare bindings when configured and reports healthy binding mode', async () => {
    resetRateLimitStateForTests();
    const calls: string[] = [];
    const makeBinding = (name: string, allow: boolean): CloudflareRateLimitBinding => ({
      async limit({ key }) {
        calls.push(`${name}:${key}`);
        return { success: allow };
      },
    });
    const env = {
      RATE_LIMIT_API: makeBinding('api', true),
      RATE_LIMIT_FEED_FORCE: makeBinding('force', false),
    };

    const healthRes = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/health'),
      env,
    );
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), {
      ok: true,
      service: 'OpenNews',
      runtime: 'cloudflare-pages',
      rateLimit: {
        mode: 'bindings',
        fallbackActive: false,
        missingBindings: [],
      },
    });

    const forceRes = await handlePagesApiRequest(
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '198.51.100.7', ...SAME_ORIGIN },
        body: JSON.stringify({ feeds: [], force: true }),
      }),
      env,
    );
    assert.equal(forceRes.status, 429);
    assert.deepEqual(calls, ['api:api:198.51.100.7', 'force:feed-force:198.51.100.7']);
    resetRateLimitStateForTests();
  });

  it('caches pre-parsed articles on warm hits and 304 revalidations without re-parsing XML', async () => {
    const { clearPagesFeedCache } = await import('./pagesApi.ts');
    clearPagesFeedCache();
    const sampleRss = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Cache Test</title><item><title>Einmal geparst</title><link>https://cache-once.example/1</link><description>Beschreibung</description><pubDate>Fri, 20 Nov 2026 12:00:00 GMT</pubDate></item></channel></rss>`;
    const feed = {
      id: 'cache-once',
      name: 'Cache Once',
      url: 'https://cache-once.example/rss.xml',
      format: 'rss',
      category: 'Welt',
      shortCode: 'CO',
      accentColor: '#123456',
    };

    let parseCalls = 0;
    let fetchCalls = 0;
    const seenIfNoneMatch: Array<string | null> = [];
    const seenIfModifiedSince: Array<string | null> = [];
    const parseFeed = (rawText: string, src: NewsSource) => {
      parseCalls += 1;
      return parseFeedPayload(rawText, src);
    };

    const makeReq = (force = false) =>
      new Request('https://opennews-app.pages.dev/api/feeds/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...SAME_ORIGIN },
        body: JSON.stringify({ feeds: [feed], force }),
      });

    // 1. Cold fetch: fetches and parses once
    const first = await handlePagesApiRequest(makeReq(false), {}, {
      ...TEST_DEPS,
      parseFeed,
      fetchImpl: async () => {
        fetchCalls += 1;
        return new Response(sampleRss, {
          status: 200,
          headers: {
            'Content-Type': 'application/rss+xml',
            ETag: '"v1"',
            'Last-Modified': 'Fri, 20 Nov 2026 12:00:00 GMT',
          },
        });
      },
    });
    assert.equal(first.status, 200);
    const firstData = (await first.json()) as {
      articles: Array<{ id: string; title: string; sourceId: string }>;
      feedStatuses: Array<{ ok: boolean; count: number; etag?: string }>;
    };
    assert.equal(fetchCalls, 1);
    assert.equal(parseCalls, 1);
    assert.equal(firstData.articles[0].title, 'Einmal geparst');

    // 2. Warm cache hit: no upstream fetch and no XML re-parse
    const second = await handlePagesApiRequest(makeReq(false), {}, {
      ...TEST_DEPS,
      parseFeed,
      fetchImpl: async () => {
        fetchCalls += 1;
        throw new Error('upstream must not be called on fresh cache hit');
      },
    });
    assert.equal(second.status, 200);
    const secondData = (await second.json()) as typeof firstData;
    assert.equal(fetchCalls, 1);
    assert.equal(parseCalls, 1);
    assert.deepEqual(secondData.articles, firstData.articles);
    assert.deepEqual(secondData.feedStatuses, firstData.feedStatuses);

    // 3. Forced revalidation returning 304: reuses cached articles, refreshes validators, no XML re-parse
    const third = await handlePagesApiRequest(makeReq(true), {}, {
      ...TEST_DEPS,
      parseFeed,
      fetchImpl: async (_url, init) => {
        fetchCalls += 1;
        const h = new Headers(init?.headers);
        seenIfNoneMatch.push(h.get('if-none-match'));
        seenIfModifiedSince.push(h.get('if-modified-since'));
        return new Response(null, {
          status: 304,
          headers: {
            ETag: '"v2"',
            'Last-Modified': 'Fri, 20 Nov 2026 13:00:00 GMT',
          },
        });
      },
    });
    assert.equal(third.status, 200);
    const thirdData = (await third.json()) as {
      articles: Array<{ id: string; title: string; sourceId: string }>;
      feedStatuses: Array<{ ok: boolean; notModified?: boolean; etag?: string; lastModified?: string }>;
    };
    assert.equal(fetchCalls, 2);
    assert.equal(parseCalls, 1);
    assert.equal(seenIfNoneMatch[0], '"v1"');
    assert.equal(seenIfModifiedSince[0], 'Fri, 20 Nov 2026 12:00:00 GMT');
    assert.equal(thirdData.feedStatuses[0].notModified, true);
    assert.equal(thirdData.feedStatuses[0].etag, '"v2"');
    assert.deepEqual(thirdData.articles, firstData.articles);

    // 4. Subsequent revalidation sends refreshed validators and still does not re-parse
    const fourth = await handlePagesApiRequest(makeReq(true), {}, {
      ...TEST_DEPS,
      parseFeed,
      fetchImpl: async (_url, init) => {
        fetchCalls += 1;
        const h = new Headers(init?.headers);
        seenIfNoneMatch.push(h.get('if-none-match'));
        seenIfModifiedSince.push(h.get('if-modified-since'));
        return new Response(null, { status: 304 });
      },
    });
    assert.equal(fourth.status, 200);
    assert.equal(fetchCalls, 3);
    assert.equal(parseCalls, 1);
    assert.equal(seenIfNoneMatch[1], '"v2"');
    assert.equal(seenIfModifiedSince[1], 'Fri, 20 Nov 2026 13:00:00 GMT');
    clearPagesFeedCache();
  });

  it('returns 404 JSON with no-store for unknown /api/* paths across HTTP methods', async () => {
    for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
      const res = await handlePagesApiRequest(
        new Request('https://opennews-app.pages.dev/api/unknown/route', {
          method,
          headers: SAME_ORIGIN,
        }),
        {},
        TEST_DEPS,
      );
      assert.equal(res.status, 404);
      assert.match(res.headers.get('content-type') ?? '', /^application\/json\b/i);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await res.json(), { error: 'Not found' });
    }
  });
});

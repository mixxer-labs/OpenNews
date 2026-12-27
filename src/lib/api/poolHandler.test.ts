import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { StoryPool } from '../stories/poolSchema.ts';
import type { ApiRuntimeDeps } from './types.ts';
import { createPoolCache, handleStoryPool } from './poolHandler.ts';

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

function makeDeps(fetchImpl: ApiRuntimeDeps['fetchPublic']): ApiRuntimeDeps {
  return {
    fetchPublic: fetchImpl,
    readPublicText: async (response) => response.text(),
  };
}

describe('poolHandler', () => {
  it('fetches, validates, caches within TTL, and answers 304 on matching ETag', async () => {
    let calls = 0;
    const cache = createPoolCache();
    const deps = makeDeps(async () => {
      calls += 1;
      return new Response(JSON.stringify(VALID_POOL), {
        status: 200,
        headers: { etag: '"pool-etag-1"', 'content-type': 'application/json' },
      });
    });

    const first = await handleStoryPool(deps, { cache, now: 1_000 });
    assert.equal(first.status, 200);
    assert.equal(first.headers?.ETag, '"pool-etag-1"');
    assert.equal(first.headers?.['Cache-Control'], 'public, max-age=300');
    assert.deepEqual(first.body, VALID_POOL);
    assert.equal(calls, 1);

    // Second call within TTL hits cache
    const second = await handleStoryPool(deps, { cache, now: 60_000 });
    assert.equal(second.status, 200);
    assert.equal(calls, 1);

    // Matching If-None-Match returns 304
    const notMod = await handleStoryPool(deps, { cache, now: 60_000, ifNoneMatch: '"pool-etag-1"' });
    assert.equal(notMod.status, 304);
    assert.equal(notMod.kind, 'empty');
    assert.equal(calls, 1);
  });

  it('forwards If-None-Match after TTL expires and refreshes cache timestamp on 304', async () => {
    const seenHeaders: Array<string | null> = [];
    const cache = createPoolCache();
    let calls = 0;
    const deps = makeDeps(async (_url, init) => {
      calls += 1;
      const h = new Headers(init?.headers);
      seenHeaders.push(h.get('if-none-match'));
      if (calls === 1) {
        return new Response(JSON.stringify(VALID_POOL), {
          status: 200,
          headers: { etag: '"pool-v1"' },
        });
      }
      return new Response(null, { status: 304, headers: { etag: '"pool-v1"' } });
    });

    await handleStoryPool(deps, { cache, now: 1_000 });
    const refreshed = await handleStoryPool(deps, { cache, now: 1_000 + 10 * 60_000 });
    assert.equal(refreshed.status, 200);
    assert.deepEqual(refreshed.body, VALID_POOL);
    assert.equal(seenHeaders[1], '"pool-v1"');
    assert.equal(calls, 2);
  });

  it('rejects invalid schema payloads without poisoning cache and returns 503 on upstream failure', async () => {
    const cache = createPoolCache();
    const badDeps = makeDeps(async () =>
      new Response(JSON.stringify({ ...VALID_POOL, stories: [{ ...VALID_POOL.stories[0], teaser: 'no' }] }), {
        status: 200,
      }),
    );

    const bad = await handleStoryPool(badDeps, { cache, now: 1_000 });
    assert.equal(bad.status, 502);

    const downDeps = makeDeps(async () => new Response('down', { status: 503 }));
    const down = await handleStoryPool(downDeps, { cache, now: 2_000 });
    assert.equal(down.status, 503);
  });

  it('serves stale cached pool when upstream temporarily fails', async () => {
    const cache = createPoolCache();
    let fail = false;
    const deps = makeDeps(async () => {
      if (fail) throw new Error('network down');
      return new Response(JSON.stringify(VALID_POOL), {
        status: 200,
        headers: { etag: '"pool-stale"' },
      });
    });

    const ok = await handleStoryPool(deps, { cache, now: 1_000 });
    assert.equal(ok.status, 200);

    fail = true;
    const stale = await handleStoryPool(deps, { cache, now: 1_000 + 10 * 60_000 });
    assert.equal(stale.status, 200);
    assert.equal(stale.headers?.['X-OpenNews-Pool-Stale'], '1');
    assert.deepEqual(stale.body, VALID_POOL);
  });

  it('rejects unsafe pool URL overrides', async () => {
    const cache = createPoolCache();
    let called = false;
    const deps = makeDeps(async () => {
      called = true;
      return new Response(JSON.stringify(VALID_POOL), { status: 200 });
    });
    const res = await handleStoryPool(deps, { cache, poolUrl: 'http://127.0.0.1/pool.json' });
    assert.equal(res.status, 503);
    assert.equal(called, false);
  });
});

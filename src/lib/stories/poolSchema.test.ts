import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseStoryPool, type StoryPool } from './poolSchema.ts';

const VALID_POOL: StoryPool = {
  version: 1,
  generatedAt: '2026-12-27T08:00:00.000Z',
  stories: [
    {
      id: 'story-abc123def456',
      firstSeenAt: '2026-12-27T06:00:00.000Z',
      updatedAt: '2026-12-27T07:45:00.000Z',
      category: 'politics',
      languages: ['de'],
      regions: ['DE', 'AT'],
      reports: [
        {
          sourceId: 'tagesschau',
          title: 'Bundestag beschließt neues Klimapaket',
          url: 'https://www.tagesschau.de/inland/klimapaket-100.html',
          publishedAt: '2026-12-27T07:45:00.000Z',
          paywalled: false,
        },
        {
          sourceId: 'spiegel',
          title: 'Klimapaket im Bundestag verabschiedet',
          url: 'https://www.spiegel.de/politik/klimapaket-a-123.html',
          publishedAt: '2026-12-27T07:20:00.000Z',
          paywalled: true,
        },
      ],
    },
  ],
};

describe('poolSchema', () => {
  it('accepts a valid StoryPool v1 payload', () => {
    const parsed = parseStoryPool(VALID_POOL);
    assert.deepEqual(parsed, VALID_POOL);
  });

  it('rejects unknown versions and invalid timestamps', () => {
    assert.equal(parseStoryPool({ ...VALID_POOL, version: 2 }), null);
    assert.equal(parseStoryPool({ ...VALID_POOL, generatedAt: 'not-a-date' }), null);
    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [{ ...VALID_POOL.stories[0], firstSeenAt: 'bad-date' }],
      }),
      null,
    );
  });

  it('rejects non-http(s) URLs and unexpected content fields (teaser, image, body, AI text)', () => {
    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [
          {
            ...VALID_POOL.stories[0],
            reports: [{ ...VALID_POOL.stories[0].reports[0], url: 'javascript:alert(1)' }],
          },
        ],
      }),
      null,
    );

    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [
          {
            ...VALID_POOL.stories[0],
            reports: [{ ...VALID_POOL.stories[0].reports[0], summary: 'Forbidden teaser' }],
          },
        ],
      }),
      null,
    );

    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [
          {
            ...VALID_POOL.stories[0],
            reports: [{ ...VALID_POOL.stories[0].reports[0], imageUrl: 'https://cdn.example/img.jpg' }],
          },
        ],
      }),
      null,
    );

    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [{ ...VALID_POOL.stories[0], aiSummary: 'Forbidden AI text' }],
      }),
      null,
    );

    assert.equal(parseStoryPool({ ...VALID_POOL, extra: true }), null);
  });

  it('rejects invalid categories, languages, or empty reports', () => {
    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [{ ...VALID_POOL.stories[0], category: 'Politik' }],
      }),
      null,
    );
    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [{ ...VALID_POOL.stories[0], languages: ['de', 'xx'] }],
      }),
      null,
    );
    assert.equal(
      parseStoryPool({
        ...VALID_POOL,
        stories: [{ ...VALID_POOL.stories[0], reports: [] }],
      }),
      null,
    );
  });
});

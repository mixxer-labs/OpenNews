import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { NewsArticle, NewsSource } from '../../types/news.ts';
import type { StoryPool } from './poolSchema.ts';
import { mergePoolIntoArticles } from './poolMerge.ts';

const CATALOG: NewsSource[] = [
  {
    id: 'tagesschau',
    name: 'Tagesschau',
    url: 'https://www.tagesschau.de/rss.xml',
    format: 'rss',
    category: 'politics',
    description: 'ARD',
    language: 'de',
    region: 'DE',
    shortCode: 'TS',
    accentColor: '#3B82F6',
    subscribed: false,
  },
  {
    id: 'spiegel',
    name: 'DER SPIEGEL',
    url: 'https://www.spiegel.de/rss.xml',
    format: 'rss',
    category: 'politics',
    description: 'Magazin',
    language: 'de',
    region: 'DE',
    shortCode: 'SP',
    accentColor: '#EF4444',
    subscribed: false,
  },
];

const POOL: StoryPool = {
  version: 1,
  generatedAt: '2026-12-27T08:00:00.000Z',
  stories: [
    {
      id: 'story-alpha',
      firstSeenAt: '2026-12-27T06:00:00.000Z',
      updatedAt: '2026-12-27T07:45:00.000Z',
      category: 'politics',
      languages: ['de'],
      regions: ['DE'],
      reports: [
        {
          sourceId: 'tagesschau',
          title: 'Bundestag beschließt Klimapaket',
          url: 'https://www.tagesschau.de/klimapaket-100.html?utm_source=rss',
          publishedAt: '2026-12-27T07:45:00.000Z',
          paywalled: false,
        },
        {
          sourceId: 'spiegel',
          title: '(S+) Klimapaket verabschiedet',
          url: 'https://www.spiegel.de/klimapaket-a-1.html',
          publishedAt: '2026-12-27T07:20:00.000Z',
          paywalled: true,
        },
      ],
    },
  ],
};

describe('poolMerge', () => {
  it('returns local articles unchanged when pool is null', () => {
    const local: NewsArticle[] = [
      {
        id: 'local-1',
        sourceId: 'tagesschau',
        sourceName: 'Tagesschau',
        sourceShortCode: 'TS',
        sourceColor: '#3B82F6',
        title: 'Bundestag beschließt Klimapaket',
        summary: 'Lokaler Teaser',
        paragraphs: ['Lokaler Absatz'],
        imageUrl: 'https://cdn.example/local.jpg',
        link: 'https://tagesschau.de/klimapaket-100.html',
        category: 'politics',
        publishedAt: '2026-12-27T07:45:00.000Z',
        readingTimeMin: 3,
        keywords: [],
      },
    ];
    assert.equal(mergePoolIntoArticles(local, null, CATALOG), local);
  });

  it('keeps local teasers/images while adding pool-only reports without teasers or images', () => {
    const local: NewsArticle[] = [
      {
        id: 'local-1',
        sourceId: 'tagesschau',
        sourceName: 'Tagesschau',
        sourceShortCode: 'TS',
        sourceColor: '#3B82F6',
        title: 'Bundestag beschließt Klimapaket',
        summary: 'Lokaler Teaser',
        paragraphs: ['Lokaler Absatz'],
        imageUrl: 'https://cdn.example/local.jpg',
        link: 'https://tagesschau.de/klimapaket-100.html',
        category: 'politics',
        publishedAt: '2026-12-27T07:45:00.000Z',
        readingTimeMin: 3,
        keywords: [],
      },
    ];

    const merged = mergePoolIntoArticles(local, POOL, CATALOG);
    assert.equal(merged.length, 2);

    const ts = merged.find(a => a.sourceId === 'tagesschau');
    assert.equal(ts?.summary, 'Lokaler Teaser');
    assert.equal(ts?.imageUrl, 'https://cdn.example/local.jpg');
    assert.equal(ts?.poolStoryId, 'story-alpha');
    assert.equal(ts?.fromPool, undefined);

    const sp = merged.find(a => a.sourceId === 'spiegel');
    assert.equal(sp?.summary, '');
    assert.deepEqual(sp?.paragraphs, []);
    assert.equal(sp?.imageUrl, undefined);
    assert.equal(sp?.fromPool, true);
    assert.equal(sp?.poolStoryId, 'story-alpha');
    assert.equal(sp?.isPaywalled, true);
    assert.equal(sp?.sourceName, 'DER SPIEGEL');
  });

  it('works with zero local subscriptions', () => {
    const merged = mergePoolIntoArticles([], POOL, CATALOG);
    assert.equal(merged.length, 2);
    assert.ok(merged.every(a => a.fromPool === true && a.summary === '' && !a.imageUrl));
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import type { NewsArticle, NewsSource } from '../../types/news.ts';
import { buildStoryPool, MAX_POOL_GZIP_BYTES } from './poolBuilder.ts';
import { parseStoryPool, type StoryPool } from './poolSchema.ts';

const NOW = Date.parse('2026-12-27T10:00:00.000Z');

function makeSource(id: string, language: NewsSource['language'] = 'de', region = 'DE'): NewsSource {
  return {
    id,
    name: id.toUpperCase(),
    url: `https://${id}.example/rss.xml`,
    format: 'rss',
    category: 'politics',
    description: '',
    language,
    region,
    subscribed: false,
    accentColor: '#000000',
    shortCode: id.slice(0, 2).toUpperCase(),
  };
}

function makeArticle(overrides: Partial<NewsArticle> & { sourceId: string; title: string; link: string }): NewsArticle {
  return {
    id: `${overrides.sourceId}-${overrides.link}`,
    sourceId: overrides.sourceId,
    sourceName: overrides.sourceId.toUpperCase(),
    sourceShortCode: 'XX',
    sourceColor: '#111111',
    title: overrides.title,
    summary: 'SHOULD NEVER ENTER POOL',
    paragraphs: ['FULL BODY SHOULD NEVER ENTER POOL'],
    imageUrl: 'https://cdn.example/secret.jpg',
    link: overrides.link,
    category: overrides.category ?? 'politics',
    publishedAt: overrides.publishedAt ?? new Date(NOW - 3_600_000).toISOString(),
    readingTimeMin: 3,
    keywords: [],
  };
}

describe('poolBuilder', () => {
  const sourcesById = new Map<string, NewsSource>([
    ['tagesschau', makeSource('tagesschau', 'de', 'DE')],
    ['spiegel', makeSource('spiegel', 'de', 'DE')],
    ['orf', makeSource('orf', 'de', 'AT')],
    ['srf', makeSource('srf', 'de', 'CH')],
  ]);

  it('drops articles older than 48h and strips all teaser, image, and body fields', () => {
    const articles: NewsArticle[] = [
      makeArticle({
        sourceId: 'tagesschau',
        title: 'Bundestag verabschiedet Digitalgesetz mit breiter Mehrheit',
        link: 'https://www.tagesschau.de/digitalgesetz-100.html',
        publishedAt: new Date(NOW - 2 * 3_600_000).toISOString(),
      }),
      makeArticle({
        sourceId: 'spiegel',
        title: '(S+) Bundestag verabschiedet Digitalgesetz mit breiter Mehrheit',
        link: 'https://www.spiegel.de/politik/digitalgesetz-plus.html',
        publishedAt: new Date(NOW - 1 * 3_600_000).toISOString(),
      }),
      makeArticle({
        sourceId: 'orf',
        title: 'Alte Meldung aus der Vorwoche',
        link: 'https://orf.at/stories/old-1/',
        publishedAt: new Date(NOW - 49 * 3_600_000).toISOString(),
      }),
    ];

    const pool = buildStoryPool(articles, sourcesById, { now: NOW });
    assert.ok(parseStoryPool(pool), 'built pool must pass strict schema validation');
    assert.equal(pool.stories.length, 1);
    assert.equal(pool.stories[0].reports.length, 2);

    const spiegelReport = pool.stories[0].reports.find(r => r.sourceId === 'spiegel');
    const tsReport = pool.stories[0].reports.find(r => r.sourceId === 'tagesschau');
    assert.equal(spiegelReport?.paywalled, true);
    assert.equal(tsReport?.paywalled, false);

    const json = JSON.stringify(pool);
    assert.equal(json.includes('SHOULD NEVER ENTER POOL'), false);
    assert.equal(json.includes('cdn.example/secret.jpg'), false);
  });

  it('preserves story id and firstSeenAt when >= 50% of URLs match previous pool, rotates otherwise', () => {
    const previousPool: StoryPool = {
      version: 1,
      generatedAt: new Date(NOW - 3_600_000).toISOString(),
      stories: [
        {
          id: 'story-existing-match',
          firstSeenAt: new Date(NOW - 10 * 3_600_000).toISOString(),
          updatedAt: new Date(NOW - 5 * 3_600_000).toISOString(),
          category: 'politics',
          languages: ['de'],
          regions: ['DE'],
          reports: [
            {
              sourceId: 'tagesschau',
              title: 'EZB senkt Leitzins überraschend um 0,25 Prozentpunkte',
              url: 'https://www.tagesschau.de/ezb-leitzins-1.html',
              publishedAt: new Date(NOW - 10 * 3_600_000).toISOString(),
              paywalled: false,
            },
            {
              sourceId: 'spiegel',
              title: 'EZB senkt Leitzins um 0,25 Prozentpunkte',
              url: 'https://www.spiegel.de/ezb-leitzins-2.html',
              publishedAt: new Date(NOW - 8 * 3_600_000).toISOString(),
              paywalled: false,
            },
          ],
        },
        {
          id: 'story-low-overlap',
          firstSeenAt: new Date(NOW - 12 * 3_600_000).toISOString(),
          updatedAt: new Date(NOW - 12 * 3_600_000).toISOString(),
          category: 'economy',
          languages: ['de'],
          regions: ['AT'],
          reports: [
            {
              sourceId: 'orf',
              title: 'Bahnstreik beginnt am Montag im ganzen Land',
              url: 'https://orf.at/bahnstreik-old-1',
              publishedAt: new Date(NOW - 12 * 3_600_000).toISOString(),
              paywalled: false,
            },
            {
              sourceId: 'srf',
              title: 'Großer Bahnstreik ab Montag',
              url: 'https://srf.ch/bahnstreik-old-2',
              publishedAt: new Date(NOW - 12 * 3_600_000).toISOString(),
              paywalled: false,
            },
            {
              sourceId: 'spiegel',
              title: 'Warnstreik bei der Bahn ab Montag',
              url: 'https://spiegel.de/bahnstreik-old-3',
              publishedAt: new Date(NOW - 12 * 3_600_000).toISOString(),
              paywalled: false,
            },
          ],
        },
      ],
    };

    const currentArticles: NewsArticle[] = [
      // 1 of 2 URLs matches story-existing-match => 50% => KEEP id & firstSeenAt
      makeArticle({
        sourceId: 'tagesschau',
        title: 'EZB senkt Leitzins überraschend um 0,25 Prozentpunkte',
        link: 'https://www.tagesschau.de/ezb-leitzins-1.html',
        publishedAt: new Date(NOW - 4 * 3_600_000).toISOString(),
      }),
      makeArticle({
        sourceId: 'orf',
        title: 'EZB senkt Leitzins überraschend um 0,25 Prozentpunkte deutlich',
        link: 'https://orf.at/ezb-leitzins-new.html',
        publishedAt: new Date(NOW - 2 * 3_600_000).toISOString(),
      }),
      // Only 1 of 3 URLs matches story-low-overlap => 33.3% => NEW id
      makeArticle({
        sourceId: 'orf',
        title: 'Bahnstreik beginnt am Montag im ganzen Land',
        link: 'https://orf.at/bahnstreik-old-1',
        category: 'economy',
        publishedAt: new Date(NOW - 2 * 3_600_000).toISOString(),
      }),
      makeArticle({
        sourceId: 'tagesschau',
        title: 'Bahnstreik beginnt am Montag mit starken Ausfällen',
        link: 'https://www.tagesschau.de/bahnstreik-new-a',
        category: 'economy',
        publishedAt: new Date(NOW - 1 * 3_600_000).toISOString(),
      }),
      makeArticle({
        sourceId: 'spiegel',
        title: 'Bahnstreik beginnt am Montag bundesweit',
        link: 'https://www.spiegel.de/bahnstreik-new-b',
        category: 'economy',
        publishedAt: new Date(NOW - 1 * 3_600_000).toISOString(),
      }),
    ];

    const nextPool = buildStoryPool(currentArticles, sourcesById, { now: NOW, previousPool });
    const ezbStory = nextPool.stories.find(s => s.reports.some(r => r.url.includes('ezb-leitzins')));
    const bahnStory = nextPool.stories.find(s => s.reports.some(r => r.url.includes('bahnstreik')));

    assert.equal(ezbStory?.id, 'story-existing-match');
    assert.equal(ezbStory?.firstSeenAt, previousPool.stories[0].firstSeenAt);
    assert.ok(bahnStory);
    assert.notEqual(bahnStory.id, 'story-low-overlap');
  });

  it('trims lowest-priority stories when gzipped size exceeds budget', () => {
    const manyArticles: NewsArticle[] = [];
    for (let i = 0; i < 60; i++) {
      manyArticles.push(
        makeArticle({
          sourceId: i % 2 === 0 ? 'tagesschau' : 'orf',
          title: `Unabhängige Meldung Nummer ${i} zu Sonderthema ${i * 13} in Sektor ${i % 7}`,
          link: `https://example.org/unique-item-${i}-${'x'.repeat(40)}`,
          publishedAt: new Date(NOW - i * 60_000).toISOString(),
        }),
      );
    }

    const pool = buildStoryPool(manyArticles, sourcesById, {
      now: NOW,
      maxGzipBytes: 1200,
      measureGzipBytes: (json) => gzipSync(Buffer.from(json, 'utf8')).byteLength,
    });
    const finalBytes = gzipSync(Buffer.from(JSON.stringify(pool), 'utf8')).byteLength;
    assert.ok(finalBytes <= 1200, `expected gzipped size <= 1200, got ${finalBytes}`);
    assert.ok(pool.stories.length > 0 && pool.stories.length < 60);
    assert.ok(MAX_POOL_GZIP_BYTES <= 300 * 1024);
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { HomeStory } from '../feeds/newsFeed.ts';
import type { NewsArticle } from '../../types/news.ts';
import {
  buildStoryDetailViewModel,
  countDistinctPublishers,
  detectWireDuplicates,
  parseStoryHash,
  resolvePublisherKey,
  storyHashFor,
} from './storyViewModel.ts';

function makeArticle(overrides: Partial<NewsArticle> & { id: string; sourceId: string; title: string }): NewsArticle {
  return {
    id: overrides.id,
    sourceId: overrides.sourceId,
    sourceName: overrides.sourceName ?? overrides.sourceId,
    sourceShortCode: overrides.sourceId.slice(0, 2).toUpperCase(),
    sourceColor: '#2563EB',
    title: overrides.title,
    summary: overrides.summary ?? '',
    paragraphs: overrides.paragraphs ?? [],
    link: overrides.link ?? `https://www.${overrides.sourceId}.de/${overrides.id}`,
    category: overrides.category ?? 'politics',
    publishedAt: overrides.publishedAt ?? '2026-12-27T08:00:00.000Z',
    readingTimeMin: 3,
    keywords: [],
    isPaywalled: overrides.isPaywalled,
    poolStoryId: overrides.poolStoryId,
  };
}

describe('storyViewModel', () => {
  it('counts distinct publishers instead of individual feeds', () => {
    const reports: NewsArticle[] = [
      makeArticle({ id: '1', sourceId: 'tagesschau', title: 'Meldung A', link: 'https://www.tagesschau.de/a' }),
      makeArticle({ id: '2', sourceId: 'sportschau-rss', title: 'Meldung B', link: 'https://www.sportschau.de/b' }),
      makeArticle({ id: '3', sourceId: 'deutschlandfunk', title: 'Meldung C', link: 'https://www.deutschlandfunk.de/c' }),
      makeArticle({ id: '4', sourceId: 'dlf-kultur', title: 'Meldung D', link: 'https://www.deutschlandfunkkultur.de/d' }),
      makeArticle({ id: '5', sourceId: 'spiegel', title: 'Meldung E', link: 'https://www.spiegel.de/e' }),
    ];

    assert.equal(resolvePublisherKey(reports[0]), 'ard');
    assert.equal(resolvePublisherKey(reports[1]), 'ard');
    assert.equal(resolvePublisherKey(reports[2]), 'deutschlandradio');
    assert.equal(resolvePublisherKey(reports[3]), 'deutschlandradio');
    assert.equal(countDistinctPublishers(reports), 3);
  });

  it('detects agency/wire duplicates across different outlets with same text', () => {
    const reports: NewsArticle[] = [
      makeArticle({
        id: '1',
        sourceId: 'tagesschau',
        title: 'Bundestag beschließt Bundeshaushalt 2027 nach langer Nachtsitzung',
      }),
      makeArticle({
        id: '2',
        sourceId: 'ntv',
        title: '+++ EIL +++ Bundestag beschließt Bundeshaushalt 2027 nach langer Nachtsitzung (dpa)',
      }),
      makeArticle({
        id: '3',
        sourceId: 'orf',
        title: 'APA: Schweizerische Nationalbank belässt Leitzins unverändert bei 0,5 Prozent',
      }),
      makeArticle({
        id: '4',
        sourceId: 'srf',
        title: 'Schweizerische Nationalbank belässt Leitzins unverändert bei 0,5 Prozent (Keystone-SDA)',
      }),
      makeArticle({
        id: '5',
        sourceId: 'spiegel',
        title: 'Warum der neue Haushalt die Koalition weiter unter Druck setzt',
      }),
    ];

    const groups = detectWireDuplicates(reports);
    assert.ok(groups.get('1'), 'tagesschau report should be flagged as duplicate');
    assert.equal(groups.get('1'), groups.get('2'), 'dpa wire copy should share group id');
    assert.ok(groups.get('3'), 'APA wire copy should be flagged as duplicate');
    assert.equal(groups.get('3'), groups.get('4'), 'APA and Keystone-SDA copies share group id');
    assert.equal(groups.get('5'), undefined, 'distinct headline must not be flagged');
  });

  it('sorts free-to-read reports before paywalled reports and keeps chronological timeline', () => {
    const paywalledNew = makeArticle({
      id: 'p1',
      sourceId: 'spiegel',
      title: '(S+) Haushaltsstreit eskaliert',
      publishedAt: '2026-12-27T10:00:00.000Z',
      isPaywalled: true,
    });
    const freeOlder = makeArticle({
      id: 'f1',
      sourceId: 'tagesschau',
      title: 'Bundestag stimmt über Haushalt ab',
      publishedAt: '2026-12-27T08:00:00.000Z',
      isPaywalled: false,
    });
    const freeNewer = makeArticle({
      id: 'f2',
      sourceId: 'deutschlandfunk',
      title: 'Haushaltsdebatte im Bundestag beendet',
      publishedAt: '2026-12-27T09:00:00.000Z',
      isPaywalled: false,
    });

    const story: HomeStory = {
      lead: paywalledNew,
      reports: [paywalledNew, freeOlder, freeNewer],
    };

    const vm = buildStoryDetailViewModel(story);
    assert.equal(vm.publisherCount, 3);
    assert.equal(vm.reportCount, 3);
    assert.equal(vm.freeCount, 2);
    assert.equal(vm.paywalledCount, 1);
    assert.deepEqual(
      vm.reports.map(item => item.article.id),
      ['f2', 'f1', 'p1'],
      'free reports must appear before paywalled reports (newest first inside each group)',
    );
    assert.deepEqual(
      vm.timeline.map(item => item.article.id),
      ['f1', 'f2', 'p1'],
      'timeline must be chronological oldest-first',
    );
  });

  it('round-trips #story-<id> hash deep links', () => {
    assert.equal(storyHashFor('story-abc123'), '#story-story-abc123');
    assert.equal(parseStoryHash('#story-story-abc123'), 'story-abc123');
    assert.equal(parseStoryHash('#other'), null);
    assert.equal(parseStoryHash(''), null);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NewsArticle } from '../../types/news';
import { filterAlertCandidatesByMinSources } from './breakingFilter';

function makeArticle(id: string, sourceId: string, title: string): NewsArticle {
  return {
    id,
    sourceId,
    sourceName: sourceId,
    sourceShortCode: sourceId.slice(0, 2).toUpperCase(),
    sourceColor: '#2563eb',
    title,
    summary: title,
    paragraphs: [title],
    link: `https://${sourceId}.example/story`,
    category: 'politics',
    isBreaking: true,
    publishedAt: '2027-01-02T07:00:00.000Z',
    readingTimeMin: 2,
    keywords: ['gipfel', 'berlin', 'einigung'],
  };
}

describe('filterAlertCandidatesByMinSources', () => {
  it('passes all candidates when minBreakingSources is 1 or unset', () => {
    const single = makeArticle('a1', 'tagesschau', 'Eilmeldung: Gipfel in Berlin erzielt Einigung');
    assert.deepEqual(filterAlertCandidatesByMinSources([single], [single], {}), [single]);
    assert.deepEqual(filterAlertCandidatesByMinSources([single], [single], { minBreakingSources: 1 }), [single]);
  });

  it('blocks single-source alerts and allows stories covered by 3+ distinct publishers', () => {
    const solo = makeArticle('s1', 'tagesschau', 'Lokale Meldung aus dem Rathaus');
    const c1 = makeArticle('c1', 'tagesschau', 'Große Einigung beim Klimagipfel in Berlin beschlossen');
    const c2 = makeArticle('c2', 'zdfheute', 'Große Einigung beim Klimagipfel in Berlin beschlossen');
    const c3 = makeArticle('c3', 'zeit', 'Große Einigung beim Klimagipfel in Berlin beschlossen');

    const result = filterAlertCandidatesByMinSources([solo, c1], [solo, c1, c2, c3], { minBreakingSources: 3 });
    assert.deepEqual(result.map(a => a.id), ['c1']);
  });
});

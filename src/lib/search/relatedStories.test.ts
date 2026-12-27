import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import { findRelatedStories } from './relatedStories.ts';

const mk = (id: string, title: string, summary: string): NewsArticle => ({
  id,
  sourceId: 'src',
  sourceName: 'Test',
  sourceShortCode: 'T',
  sourceColor: '#111111',
  title,
  summary,
  paragraphs: [summary],
  link: `https://example.org/${id}`,
  category: 'technology',
  publishedAt: new Date().toISOString(),
  readingTimeMin: 2,
  keywords: [],
});

describe('findRelatedStories (TF-IDF local cosine)', () => {
  it('ranks semantically related stories above unrelated ones without cloud AI', () => {
    const target = mk('t', 'Windkraft treibt Strompreis nach unten', 'Erneuerbare Energien und volle Speicher senken die Strompreise.');
    const related = mk('r', 'Rekord bei Windkraft und Stromexport', 'Windparks liefern viel Energie, Strompreise fallen weiter.');
    const unrelated = mk('u', 'Fußball-Bundesliga startet nach Winterpause', 'Der Tabellenführer trifft auswärts auf den Meister.');

    const results = findRelatedStories(target, [target, unrelated, related], 3);
    assert.equal(results.length, 1);
    assert.equal(results[0].article.id, 'r');
    assert.ok(results[0].score > 0.1);
  });
});

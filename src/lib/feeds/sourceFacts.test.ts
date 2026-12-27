import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { NewsArticle, NewsSource } from '../../types/news.ts';
import {
  analyzeStoryBlindspot,
  getSourceFact,
  SOURCE_FACTS,
} from './sourceFacts.ts';
import { isSafeClientHttpUrl } from '../api/clientHttpUrl.ts';

function makeArticle(id: string, sourceId: string): NewsArticle {
  return {
    id,
    sourceId,
    sourceName: sourceId,
    sourceShortCode: sourceId.slice(0, 2).toUpperCase(),
    sourceColor: '#2563EB',
    title: `Bericht ${id}`,
    summary: '',
    paragraphs: [],
    link: `https://${sourceId}.example/${id}`,
    category: 'politics',
    publishedAt: '2026-12-27T10:00:00.000Z',
    readingTimeMin: 2,
    keywords: [],
  };
}

function makeSource(id: string, language: NewsSource['language'], region: string): NewsSource {
  return {
    id,
    name: id,
    url: `https://${id}.example/rss.xml`,
    format: 'rss',
    category: 'politics',
    description: '',
    language,
    region,
    subscribed: false,
    accentColor: '#2563EB',
    shortCode: id.slice(0, 2).toUpperCase(),
  };
}

describe('sourceFacts', () => {
  it('only contains verified entries with valid HTTPS primary evidence URLs and checkedAt dates', () => {
    assert.ok(Object.keys(SOURCE_FACTS).length >= 18);
    for (const [key, fact] of Object.entries(SOURCE_FACTS)) {
      assert.equal(fact.sourceId, key);
      assert.ok(fact.owner.length > 0);
      assert.ok(fact.evidenceUrl.startsWith('https://'), `evidenceUrl must be https for ${key}`);
      assert.equal(isSafeClientHttpUrl(fact.evidenceUrl), true, `unsafe evidenceUrl for ${key}`);
      assert.match(fact.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('returns null for unverified sources so UI explicitly displays "nicht geprüft"', () => {
    assert.equal(getSourceFact('unknown-blog-xyz'), null);
    assert.ok(getSourceFact('tagesschau'));
    assert.equal(getSourceFact('tagesschau')?.ownershipType, 'public');
    assert.equal(getSourceFact('taz')?.ownershipType, 'cooperative');
    assert.equal(getSourceFact('netzpolitik')?.ownershipType, 'nonprofit');
  });

  it('reports descriptive blindspot observations for single ownership type, country, or language', () => {
    const sourcesById = new Map<string, NewsSource>([
      ['tagesschau', makeSource('tagesschau', 'de', 'DE')],
      ['zdfheute', makeSource('zdfheute', 'de', 'DE')],
      ['spiegel', makeSource('spiegel', 'de', 'DE')],
      ['orf', makeSource('orf', 'de', 'AT')],
      ['bbc', makeSource('bbc', 'en', 'UK')],
    ]);

    const onlyPublicDe = analyzeStoryBlindspot(
      [makeArticle('1', 'tagesschau'), makeArticle('2', 'zdfheute')],
      sourcesById,
    );
    assert.equal(onlyPublicDe.singleOwnershipType, 'public');
    assert.equal(onlyPublicDe.singleCountry, 'DE');
    assert.equal(onlyPublicDe.singleLanguage, 'de');

    const diverse = analyzeStoryBlindspot(
      [makeArticle('1', 'tagesschau'), makeArticle('2', 'spiegel'), makeArticle('3', 'orf'), makeArticle('4', 'bbc')],
      sourcesById,
    );
    assert.equal(diverse.singleOwnershipType, null);
    assert.equal(diverse.singleCountry, null);
    assert.equal(diverse.singleLanguage, null);

    // Single report does not trigger multi-source blindspot comparison
    const single = analyzeStoryBlindspot([makeArticle('1', 'tagesschau')], sourcesById);
    assert.equal(single.singleOwnershipType, null);
    assert.equal(single.singleCountry, null);
    assert.equal(single.singleLanguage, null);
  });
});

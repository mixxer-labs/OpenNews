import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news';
import type { HomeStory } from '../feeds/newsFeed';
import {
  applyCalmMode,
  DEFAULT_CALM_MODE,
  DEFAULT_STRESS_KEYWORDS,
  parseStressKeywordInput,
} from './calmMode';

function makeStory(
  id: string,
  title: string,
  category: NewsArticle['category'],
  options: { isBreaking?: boolean; sources?: string[]; summary?: string } = {},
): HomeStory {
  const sourceList = options.sources ?? [`src-${id}`];
  const reports: NewsArticle[] = sourceList.map((sourceId, idx) => ({
    id: `${id}-${idx}`,
    sourceId,
    sourceName: sourceId.toUpperCase(),
    sourceShortCode: sourceId.slice(0, 2).toUpperCase(),
    sourceColor: '#334155',
    title,
    summary: options.summary ?? '',
    paragraphs: [],
    link: `https://${sourceId}.example.org/${id}`,
    category,
    publishedAt: '2026-12-27T10:00:00Z',
    readingTimeMin: 2,
    keywords: [],
    ...(options.isBreaking ? { isBreaking: true } : {}),
  }));
  return { lead: reports[0], reports };
}

test('applyCalmMode leaves stories untouched when disabled', () => {
  const stories = [
    makeStory('s1', 'Große Explosion in Lagerhalle', 'society'),
    makeStory('s2', 'Neue Bibliothek eröffnet', 'culture'),
  ];
  const result = applyCalmMode(stories, { ...DEFAULT_CALM_MODE, enabled: false });
  assert.deepEqual(
    result.map(s => s.lead.id),
    ['s1-0', 's2-0'],
  );
  assert.equal(result[0].calmDampened, undefined);
  assert.equal(result[0].plainTextOnly, undefined);
});

test('applyCalmMode dampens matching stress keywords and topics without deleting them', () => {
  const stressful = makeStory('stress', 'Bericht über Raketenangriff in der Region', 'politics');
  const dampenedTopic = makeStory('topic', 'Börse schließt im Minus', 'economy');
  const calm = makeStory('calm', 'Forschung entdeckt neue Solarzelle', 'science');

  const result = applyCalmMode([stressful, dampenedTopic, calm], {
    enabled: true,
    stressKeywords: [...DEFAULT_STRESS_KEYWORDS],
    dampenedTopics: ['economy'],
  });

  // Calm story moves first; matching stories are kept at the end (not deleted)
  assert.deepEqual(
    result.map(s => s.lead.id),
    ['calm-0', 'stress-0', 'topic-0'],
  );
  assert.equal(result[0].calmDampened, undefined);
  assert.equal(result[1].calmDampened, true);
  assert.equal(result[1].plainTextOnly, true);
  assert.equal(result[2].calmDampened, true);
  assert.equal(result[2].plainTextOnly, undefined);
});

test('applyCalmMode keeps critical breaking stories (>= 3 distinct publishers) in place as plainTextOnly', () => {
  const criticalBreaking = makeStory(
    'critical',
    'Eilmeldung: Schweres Erdbeben erschüttert Küste',
    'politics',
    { isBreaking: true, sources: ['tagesschau', 'zdfheute', 'spiegel'] },
  );
  const regularStress = makeStory(
    'single',
    'Eilmeldung: Explosion in Werkstatt',
    'society',
    { isBreaking: true, sources: ['tagesschau', 'tagesschau-regional'] },
  );
  const calm = makeStory('calm', 'Neuer Park wird geplant', 'culture');

  const result = applyCalmMode([criticalBreaking, regularStress, calm], {
    enabled: true,
    stressKeywords: ['erdbeben', 'explosion'],
    dampenedTopics: [],
  });

  // Critical breaking stays first as plain text; single-publisher stress story is dampened behind calm
  assert.deepEqual(
    result.map(s => s.lead.id),
    ['critical-0', 'calm-0', 'single-0'],
  );
  assert.equal(result[0].plainTextOnly, true);
  assert.equal(result[0].calmDampened, undefined);
  assert.equal(result[2].calmDampened, true);
  assert.equal(result[2].plainTextOnly, true);
});

test('parseStressKeywordInput cleans, deduplicates, and ignores too-short entries', () => {
  assert.deepEqual(
    parseStressKeywordInput(' Explosion, a , anschlag\nEXPLOSION,  krieg '),
    ['explosion', 'anschlag', 'krieg'],
  );
});

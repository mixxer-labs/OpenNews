import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { HomeStory } from '../feeds/newsFeed.ts';
import type { ArticleCategory, NewsArticle, PersonalizationProfile } from '../../types/news.ts';
import {
  buildEdition,
  EDITION_STORY_COUNTS,
  resolveEditionSlot,
} from './dailyEdition.ts';

function makeStory(
  id: string,
  category: ArticleCategory,
  publisherCount: number,
  hoursAgo = 1,
): HomeStory {
  const publishedAt = new Date(Date.parse('2026-12-27T09:00:00.000Z') - hoursAgo * 3_600_000).toISOString();
  const reports: NewsArticle[] = Array.from({ length: publisherCount }, (_, idx) => ({
    id: `${id}-r${idx}`,
    sourceId: `source-${id}-${idx}`,
    sourceName: `Verlag ${idx + 1}`,
    sourceShortCode: `V${idx + 1}`,
    sourceColor: '#2563EB',
    title: `Story ${id} Bericht ${idx + 1}`,
    summary: '',
    paragraphs: [],
    link: `https://publisher-${id}-${idx}.de/${id}`,
    category,
    publishedAt,
    readingTimeMin: 2,
    keywords: [],
  }));
  return { lead: reports[0], reports };
}

function emptyProfile(topicWeights: Record<string, number> = {}): PersonalizationProfile {
  return {
    likedIds: [],
    dislikedIds: [],
    bookmarkedIds: [],
    readIds: [],
    topicWeights,
    sourceWeights: {},
    keywordWeights: {},
    readingSecondsByTopic: {},
    readingSecondsBySource: {},
    totalReadingSeconds: 0,
  };
}

describe('dailyEdition', () => {
  it('maps minutes to exact finite story counts (3->5, 5->8, 10->15)', () => {
    assert.deepEqual(EDITION_STORY_COUNTS, { 3: 5, 5: 8, 10: 15 });
  });

  it('distinguishes morning and evening slots deterministically', () => {
    assert.equal(resolveEditionSlot(new Date(2026, 11, 27, 8, 30)), 'morning');
    assert.equal(resolveEditionSlot(new Date(2026, 11, 27, 14, 59)), 'morning');
    assert.equal(resolveEditionSlot(new Date(2026, 11, 27, 15, 0)), 'evening');
    assert.equal(resolveEditionSlot(new Date(2026, 11, 27, 21, 15)), 'evening');
  });

  it('guarantees at least one important story outside top user interests', () => {
    const stories: HomeStory[] = [
      ...Array.from({ length: 8 }, (_, i) => makeStory(`tech-${i}`, 'technology', 3, i)),
      makeStory('pol-big', 'politics', 5, 1),
      makeStory('sci-small', 'science', 2, 2),
    ];

    const profile = emptyProfile({ technology: 20, economy: 10 });
    const edition = buildEdition(stories, profile, 3, new Date(2026, 11, 27, 9, 0));

    assert.equal(edition.slot, 'morning');
    assert.equal(edition.minutes, 3);
    assert.equal(edition.items.length, 5);
    assert.equal(edition.editionKey, '2026-12-27-morning');

    const outside = edition.items.filter(item => item.isOutsideInterests);
    assert.ok(outside.length >= 1, 'must include at least 1 story outside top user interests');
    assert.equal(outside[0].story.lead.category, 'politics', 'should choose highest-importance outside story');
  });

  it('never exceeds the requested finite count even with many available stories', () => {
    const stories = Array.from({ length: 30 }, (_, i) =>
      makeStory(`s-${i}`, i % 2 === 0 ? 'politics' : 'economy', (i % 4) + 1, i),
    );
    const edition5 = buildEdition(stories, emptyProfile(), 5, new Date(2026, 11, 27, 18, 0));
    assert.equal(edition5.slot, 'evening');
    assert.equal(edition5.items.length, 8);

    const edition10 = buildEdition(stories, emptyProfile(), 10, new Date(2026, 11, 27, 18, 0));
    assert.equal(edition10.items.length, 15);
  });
});

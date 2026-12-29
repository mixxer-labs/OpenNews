import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { HomeStory } from '../feeds/newsFeed.ts';
import type { NewsArticle } from '../../types/news.ts';
import {
  computeSinceYouLeft,
  markStoriesSeen,
  MAX_SEEN_STORY_ENTRIES,
  SINCE_YOU_LEFT_THRESHOLD_MS,
} from './sinceYouLeft.ts';
import { deriveStoryId } from './storyViewModel.ts';

const NOW = Date.parse('2026-12-27T18:00:00.000Z');
const HOUR = 3_600_000;

function makeStory(id: string, publishedHoursAgo: number[]): HomeStory {
  const reports: NewsArticle[] = publishedHoursAgo.map((hoursAgo, idx) => ({
    id: `${id}-r${idx}`,
    sourceId: `src-${idx}`,
    sourceName: `Verlag ${idx + 1}`,
    sourceShortCode: `V${idx + 1}`,
    sourceColor: '#2563EB',
    title: `Story ${id} Report ${idx + 1}`,
    summary: '',
    paragraphs: [],
    link: `https://src-${idx}.de/${id}-${idx}`,
    category: 'politics',
    publishedAt: new Date(NOW - hoursAgo * HOUR).toISOString(),
    readingTimeMin: 2,
    keywords: [],
  }));
  return { lead: reports[0], reports };
}

describe('sinceYouLeft', () => {
  it('returns null when absence is <= 8 hours or lastVisitAt is null', () => {
    const stories = [makeStory('s1', [1])];
    assert.equal(computeSinceYouLeft(stories, null, {}, NOW), null);
    assert.equal(
      computeSinceYouLeft(stories, NOW - SINCE_YOU_LEFT_THRESHOLD_MS, {}, NOW),
      null,
    );
    assert.equal(computeSinceYouLeft(stories, NOW - 2 * HOUR, {}, NOW), null);
  });

  it('returns only new stories and stories with new reports since lastVisitAt / seenByStory after > 8h', () => {
    const oldUnchanged = makeStory('old', [12]);
    const updatedStory = makeStory('updated', [12, 2, 1]);
    const brandNew = makeStory('new', [3]);
    const alreadySeenLatest = makeStory('seen', [12, 4]);

    const seenMap: Record<string, number> = {
      [deriveStoryId(alreadySeenLatest)]: NOW - 2 * HOUR,
    };

    const result = computeSinceYouLeft(
      [oldUnchanged, updatedStory, brandNew, alreadySeenLatest],
      NOW - 10 * HOUR,
      seenMap,
      NOW,
    );

    assert.ok(result);
    assert.equal(result.gapMs, 10 * HOUR);
    assert.deepEqual(
      result.updates.map(u => [u.story.lead.id, u.newReportsCount, u.isNewStory]),
      [
        ['updated-r0', 2, false],
        ['new-r0', 1, true],
      ],
    );
  });

  it('caps seen story map to MAX_SEEN_STORY_ENTRIES keeping the newest entries', () => {
    const stories = Array.from({ length: MAX_SEEN_STORY_ENTRIES + 20 }, (_, i) =>
      makeStory(`s-${i}`, [1]),
    );
    const initial: Record<string, number> = {};
    for (let i = 0; i < 20; i += 1) {
      initial[`old-${i}`] = NOW - (100 + i) * HOUR;
    }
    const next = markStoriesSeen(initial, stories, NOW);
    assert.equal(Object.keys(next).length, MAX_SEEN_STORY_ENTRIES);
    assert.equal('old-19' in next, false);
  });

  it('deduplicates duplicate stories and tracking-param report URLs instead of emitting duplicate updates', () => {
    const base = makeStory('dup', [12, 2]);
    base.reports[1] = {
      ...base.reports[1],
      link: 'https://www.tagesschau.de/live-2?utm_source=rss',
    };
    const sameUrlDuplicate: NewsArticle = {
      ...base.reports[1],
      id: 'dup-copy',
      link: 'https://tagesschau.de/live-2/',
    };
    const storyA: HomeStory = { lead: base.lead, reports: [...base.reports, sameUrlDuplicate] };
    const storyB: HomeStory = { lead: base.lead, reports: [base.reports[1]] };

    const result = computeSinceYouLeft([storyA, storyB], NOW - 10 * HOUR, {}, NOW);
    assert.ok(result);
    assert.equal(result.updates.length, 1, 'same storyId must not appear as duplicate entries');
    assert.equal(result.updates[0].newReportsCount, 1, 'tracking-param duplicate URL must count once');
    assert.equal(result.updates[0].isNewStory, false);
  });

  it('does not resurface reports older than lastVisitAt when seenByStory entry is stale', () => {
    const staleSeen = makeStory('stale-seen', [18, 11]);
    const seenMap: Record<string, number> = {
      [deriveStoryId(staleSeen)]: NOW - 20 * HOUR,
    };
    const result = computeSinceYouLeft([staleSeen], NOW - 10 * HOUR, seenMap, NOW);
    assert.equal(result, null);
  });
});

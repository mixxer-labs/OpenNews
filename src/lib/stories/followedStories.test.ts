import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { HomeStory } from '../feeds/newsFeed.ts';
import type { NewsArticle } from '../../types/news.ts';
import {
  computeFollowedUpdates,
  FOLLOW_EXPIRY_MS,
  followStory,
  markFollowedStorySeen,
  pruneExpiredFollowedStories,
  sanitizeFollowedStories,
  toggleFollowAlert,
  unfollowStory,
} from './followedStories.ts';
import { deriveStoryId } from './storyViewModel.ts';

const NOW = Date.parse('2026-12-27T12:00:00.000Z');
const DAY = 24 * 3_600_000;

function makeStory(id: string, urls: string[], updatedAtMs = NOW): HomeStory {
  const reports: NewsArticle[] = urls.map((url, idx) => ({
    id: `${id}-r${idx}`,
    sourceId: `src-${idx}`,
    sourceName: `Verlag ${idx + 1}`,
    sourceShortCode: `V${idx + 1}`,
    sourceColor: '#2563EB',
    title: `Story ${id} Report ${idx + 1}`,
    summary: '',
    paragraphs: [],
    link: url,
    category: 'politics',
    publishedAt: new Date(updatedAtMs - idx * 60_000).toISOString(),
    readingTimeMin: 2,
    keywords: [],
  }));
  return { lead: reports[0], reports };
}

describe('followedStories', () => {
  it('follows, toggles alert, computes unread report counts, marks seen, and unfollows', () => {
    const story = makeStory('alpha', ['https://a.de/1']);
    const storyId = deriveStoryId(story);

    let list = followStory([], story, { alertEnabled: false, nowMs: NOW });
    assert.equal(list.length, 1);
    assert.equal(list[0].storyId, storyId);
    assert.equal(list[0].alertEnabled, false);

    // Toggle alert ON
    list = toggleFollowAlert(list, storyId, true);
    assert.equal(list[0].alertEnabled, true);

    // Two new reports arrive
    const updatedStory = makeStory('alpha', ['https://a.de/1', 'https://b.de/2', 'https://c.de/3'], NOW + 3_600_000);
    const updates = computeFollowedUpdates(list, [updatedStory]);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].storyId, storyId);
    assert.equal(updates[0].newReportCount, 2);
    assert.equal(updates[0].alertEnabled, true);

    // Mark seen resets unread count to 0
    list = markFollowedStorySeen(list, updatedStory, NOW + 3_600_000);
    assert.equal(computeFollowedUpdates(list, [updatedStory]).length, 0);

    // Unfollow removes entry
    list = unfollowStory(list, storyId);
    assert.equal(list.length, 0);
  });

  it('expires followed stories after 14 days of inactivity', () => {
    const fresh = makeStory('fresh', ['https://a.de/fresh']);
    const stale = makeStory('stale', ['https://a.de/stale']);

    const entries = [
      ...followStory([], fresh, { nowMs: NOW - 5 * DAY }),
      ...followStory([], stale, { nowMs: NOW - FOLLOW_EXPIRY_MS - 1_000 }),
    ];

    const pruned = pruneExpiredFollowedStories(entries, NOW);
    assert.equal(pruned.length, 1);
    assert.equal(pruned[0].storyId, deriveStoryId(fresh));
  });

  it('sanitizes malformed backup/sync entries safely', () => {
    const clean = sanitizeFollowedStories([
      {
        storyId: 's-1',
        title: 'Titel',
        followedAt: 1000,
        lastActivityAt: 2000,
        seenReportUrls: ['https://a.de/1', 'javascript:alert(1)'],
        alertEnabled: true,
      },
      { bad: true },
      null,
    ]);
    assert.equal(clean.length, 1);
    assert.deepEqual(clean[0].seenReportUrls, ['https://a.de/1']);
  });

  it('tracks evolving updates when lead changes, deduplicates tracking-param URLs, and retains newest seen URLs', () => {
    const initialLead = makeStory('evolve', ['https://tagesschau.de/live-1?utm_source=rss']);
    let entries = followStory([], initialLead, { alertEnabled: true, nowMs: NOW });

    // Same report with different tracking params / trailing slash must NOT count as new
    const sameWithParams = makeStory('evolve-new-lead', [
      'https://www.tagesschau.de/live-1/',
      'https://zeit.de/update-2?fbclid=abc123',
    ], NOW + 3_600_000);
    // Lead changed completely (different id/link/title), but shares normalized URL with initialLead
    sameWithParams.reports[0] = {
      ...sameWithParams.reports[0],
      id: 'new-lead-id',
      title: 'Neuer Titel nach Update',
      link: 'https://www.tagesschau.de/live-1/',
    };
    sameWithParams.lead = sameWithParams.reports[1];

    const updates = computeFollowedUpdates(entries, [sameWithParams]);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].storyId, entries[0].storyId);
    assert.equal(updates[0].newReportCount, 1);
    assert.equal(updates[0].title, sameWithParams.lead.title, 'headline must stay verbatim from a real report');

    // Marking seen on lead-changed cluster clears unread count
    entries = markFollowedStorySeen(entries, sameWithParams, NOW + 3_600_000);
    assert.equal(computeFollowedUpdates(entries, [sameWithParams]).length, 0);

    // Overflow past 80 seen URLs must retain the NEWEST URLs so they do not reappear as unread
    const manyUrls = Array.from({ length: 95 }, (_, i) => `https://ticker.de/item-${i}`);
    const tickerStory = makeStory('ticker', manyUrls, NOW + 7_200_000);
    let tickerEntries = followStory([], tickerStory, { nowMs: NOW + 7_200_000 });
    const latestOnly = makeStory('ticker-latest', [manyUrls[94]], NOW + 7_300_000);
    tickerEntries = markFollowedStorySeen(tickerEntries, tickerStory, NOW + 7_200_000);
    assert.equal(computeFollowedUpdates(tickerEntries, [latestOnly]).length, 0);
  });
});

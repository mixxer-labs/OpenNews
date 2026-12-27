import assert from 'node:assert/strict';
import test from 'node:test';
import type { NewsArticle } from '../../types/news';
import type { DailyEdition } from '../stories/dailyEdition';
import {
  buildEditionPlaylist,
  nextChapterIndex,
  prevChapterIndex,
  toMediaMetadataInit,
} from './editionPlaylist';

function makeEdition(): DailyEdition {
  const mk = (id: string, title: string, sourceName: string, summary: string): NewsArticle => ({
    id,
    sourceId: sourceName.toLowerCase(),
    sourceName,
    sourceShortCode: sourceName.slice(0, 2).toUpperCase(),
    sourceColor: '#1d4ed8',
    title,
    summary,
    paragraphs: [],
    link: `https://example.org/${id}`,
    category: 'politics',
    publishedAt: '2026-12-27T08:00:00Z',
    readingTimeMin: 2,
    keywords: [],
  });
  return {
    editionKey: '2026-12-27-morning',
    slot: 'morning',
    minutes: 3,
    targetCount: 5,
    generatedAt: '2026-12-27T08:00:00Z',
    items: [
      {
        story: {
          lead: mk('a1', 'Haushalt verabschiedet', 'Tagesschau', 'Der Bundestag hat den Entwurf beschlossen.'),
          reports: [mk('a1', 'Haushalt verabschiedet', 'Tagesschau', '')],
        },
        publisherCount: 3,
        isOutsideInterests: false,
      },
      {
        story: {
          lead: mk('a2', 'Neue Bahnstrecke eröffnet', 'ZDFheute', 'Züge fahren künftig schneller.'),
          reports: [mk('a2', 'Neue Bahnstrecke eröffnet', 'ZDFheute', '')],
        },
        publisherCount: 1,
        isOutsideInterests: true,
      },
    ],
  };
}

test('buildEditionPlaylist creates ordered intro + story chapters with spoken scripts and durations', () => {
  const playlist = buildEditionPlaylist(makeEdition(), 'de');
  assert.equal(playlist.chapters.length, 3);
  assert.equal(playlist.chapters[0].index, 0);
  assert.equal(playlist.chapters[0].articleId, undefined);
  assert.ok(playlist.chapters[0].spokenText.includes('Morgenausgabe'));
  assert.equal(playlist.chapters[1].articleId, 'a1');
  assert.ok(playlist.chapters[1].spokenText.includes('Tagesschau'));
  assert.ok(playlist.chapters[1].spokenText.includes('Haushalt verabschiedet'));
  assert.equal(playlist.chapters[2].articleId, 'a2');
  assert.ok(playlist.totalEstimatedSec > 0);
});

test('nextChapterIndex and prevChapterIndex clamp and return null at end', () => {
  assert.equal(nextChapterIndex(0, 3), 1);
  assert.equal(nextChapterIndex(2, 3), null);
  assert.equal(prevChapterIndex(0, 3), 0);
  assert.equal(prevChapterIndex(2, 3), 1);
  assert.equal(prevChapterIndex(0, 0), null);
});

test('toMediaMetadataInit maps chapter to MediaSession metadata descriptor', () => {
  const playlist = buildEditionPlaylist(makeEdition(), 'en');
  const meta = toMediaMetadataInit(playlist.chapters[1], playlist.title);
  assert.equal(meta.title, 'Haushalt verabschiedet');
  assert.equal(meta.artist, 'Tagesschau');
  assert.equal(meta.album, playlist.title);
});

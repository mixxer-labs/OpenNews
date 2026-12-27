import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NewsArticle } from '../../types/news.ts';
import { computeWhatsNewDiff } from './whatsNew.ts';

const baseArticle = (id: string, sourceName: string, title: string, publishedAt: string): NewsArticle => ({
  id,
  sourceId: sourceName.toLowerCase(),
  sourceName,
  sourceShortCode: sourceName.slice(0, 2).toUpperCase(),
  sourceColor: '#333333',
  title,
  summary: title,
  paragraphs: [title],
  link: `https://example.org/${id}`,
  category: 'politics',
  publishedAt,
  readingTimeMin: 2,
  keywords: [],
});

describe('computeWhatsNewDiff', () => {
  it('returns only newly published, unseen reports since last read', () => {
    const t0 = Date.parse('2026-12-27T10:00:00Z');
    const reports = [
      baseArticle('old-1', 'Tagesschau', 'Erste Meldung', '2026-12-27T09:00:00Z'),
      baseArticle('new-1', 'ZDFheute', 'Ministerium legt Entwurf vor', '2026-12-27T11:00:00Z'),
      baseArticle('new-2', 'ZEIT ONLINE', 'Reaktionen der Opposition', '2026-12-27T12:00:00Z'),
      baseArticle('seen-1', 'DER SPIEGEL', 'Bereits gelesen', '2026-12-27T12:30:00Z'),
    ];
    const diff = computeWhatsNewDiff(reports, t0, new Set(['seen-1']));
    assert.equal(diff.hasChanges, true);
    assert.deepEqual(diff.newReports.map(r => r.id), ['new-2', 'new-1']);
    assert.deepEqual(diff.newSourceNames, ['ZEIT ONLINE', 'ZDFheute']);
    assert.equal(diff.summaryLines[0], 'ZEIT ONLINE: Reaktionen der Opposition');
  });

  it('reports no changes when nothing newer exists', () => {
    const t0 = Date.parse('2026-12-27T15:00:00Z');
    const reports = [baseArticle('old-1', 'Tagesschau', 'Alte Meldung', '2026-12-27T10:00:00Z')];
    const diff = computeWhatsNewDiff(reports, t0);
    assert.equal(diff.hasChanges, false);
    assert.equal(diff.summaryLines.length, 0);
  });
});

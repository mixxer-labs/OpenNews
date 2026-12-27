import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import { I18nProvider } from '../../lib/i18n/i18n';
import type { NewsArticle } from '../../types/news';
import { StoryDetailModal } from '../story/StoryDetailModal';

function makeArticle(overrides: Partial<NewsArticle> & { id: string; sourceId: string; title: string }): NewsArticle {
  return {
    id: overrides.id,
    sourceId: overrides.sourceId,
    sourceName: overrides.sourceName ?? overrides.sourceId,
    sourceShortCode: overrides.sourceId.slice(0, 2).toUpperCase(),
    sourceColor: '#2563EB',
    title: overrides.title,
    summary: '',
    paragraphs: [],
    link: overrides.link ?? `https://www.${overrides.sourceId}.de/${overrides.id}`,
    category: 'politics',
    publishedAt: overrides.publishedAt ?? '2026-12-27T08:00:00.000Z',
    readingTimeMin: 3,
    keywords: [],
    isPaywalled: overrides.isPaywalled,
  };
}

describe('StoryDetailModal', () => {
  it('renders publisher count, free-to-read first, agency duplicate badge, original links, and timeline', () => {
    const onOpenReport = vi.fn();
    const onClose = vi.fn();

    const paywalled = makeArticle({
      id: 'p1',
      sourceId: 'spiegel',
      sourceName: 'DER SPIEGEL',
      title: '(S+) Haushaltsdebatte im Bundestag spitzt sich zu',
      publishedAt: '2026-12-27T10:00:00.000Z',
      isPaywalled: true,
    });
    const ts = makeArticle({
      id: 'f1',
      sourceId: 'tagesschau',
      sourceName: 'Tagesschau',
      title: 'Bundestag beschließt Bundeshaushalt 2027 nach langer Nachtsitzung',
      publishedAt: '2026-12-27T08:00:00.000Z',
      isPaywalled: false,
    });
    const ntv = makeArticle({
      id: 'f2',
      sourceId: 'ntv',
      sourceName: 'n-tv',
      title: 'Bundestag beschließt Bundeshaushalt 2027 nach langer Nachtsitzung',
      publishedAt: '2026-12-27T09:00:00.000Z',
      isPaywalled: false,
    });
    const sportschau = makeArticle({
      id: 'f3',
      sourceId: 'sportschau-rss',
      sourceName: 'Sportschau',
      title: 'Haushaltsfolgen für die Sportförderung',
      publishedAt: '2026-12-27T09:30:00.000Z',
      isPaywalled: false,
    });

    const story: HomeStory = {
      lead: paywalled,
      reports: [paywalled, ts, ntv, sportschau],
    };

    render(
      <I18nProvider lang="de">
        <StoryDetailModal story={story} onOpenReport={onOpenReport} onClose={onClose} />
      </I18nProvider>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    // 4 feeds, but tagesschau + sportschau-rss both belong to ARD => 3 publishers
    expect(dialog.textContent).toContain('3 Verlage');
    expect(dialog.textContent).toContain('gleicher Text');
    expect(dialog.textContent).toContain('Frei lesbar zuerst');

    // Original external links exist
    const externalLinks = screen.getAllByRole('link');
    expect(externalLinks.some(a => a.getAttribute('href') === ts.link)).toBe(true);

    // Lead title is promoted to the most neutral free-to-read existing headline (F5)
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Haushaltsfolgen für die Sportförderung');

    // Clicking a report opens it inside OpenNews Reader
    fireEvent.click(screen.getByRole('button', { name: 'Haushaltsfolgen für die Sportförderung' }));
    expect(onOpenReport).toHaveBeenCalledWith(sportschau);

    // Switch to timeline tab
    fireEvent.click(screen.getByTestId('story-tab-timeline'));
    expect(screen.getByTestId('story-timeline-list')).toBeInTheDocument();

    // Follow story and enable alert toggle
    fireEvent.click(screen.getByTestId('story-follow-button'));
    expect(screen.getByTestId('story-follow-button')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('story-follow-alert-button'));
    expect(screen.getByTestId('story-follow-alert-button')).toHaveAttribute('aria-pressed', 'true');

    // Escape closes dialog
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

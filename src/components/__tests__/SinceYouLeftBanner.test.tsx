import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import { I18nProvider } from '../../lib/i18n/i18n';
import type { SinceYouLeftResult } from '../../lib/stories/sinceYouLeft';
import { SinceYouLeftBanner } from '../home/SinceYouLeftBanner';

function makeStory(id: string, title: string): HomeStory {
  const article = {
    id,
    sourceId: 'tagesschau',
    sourceName: 'Tagesschau',
    sourceShortCode: 'TS',
    sourceColor: '#2563EB',
    title,
    summary: '',
    paragraphs: [],
    link: `https://tagesschau.de/${id}`,
    category: 'politics' as const,
    publishedAt: '2026-12-27T10:00:00.000Z',
    readingTimeMin: 2,
    keywords: [],
  };
  return { lead: article, reports: [article] };
}

describe('SinceYouLeftBanner', () => {
  it('displays hours away, new developments, opens articles, and dismisses cleanly', () => {
    const onOpenArticle = vi.fn();
    const onDismiss = vi.fn();
    const summary: SinceYouLeftResult = {
      gapMs: 11 * 3_600_000,
      updates: [
        { storyId: 's1', story: makeStory('s1', 'Neue Entwicklung A'), newReportsCount: 2, isNewStory: false },
        { storyId: 's2', story: makeStory('s2', 'Neue Story B'), newReportsCount: 1, isNewStory: true },
      ],
    };

    render(
      <I18nProvider lang="de">
        <SinceYouLeftBanner summary={summary} onOpenArticle={onOpenArticle} onDismiss={onDismiss} />
      </I18nProvider>,
    );

    const banner = screen.getByTestId('since-you-left-banner');
    expect(banner.textContent).toContain('Seit du weg warst');
    expect(banner.textContent).toContain('11 Std.');
    expect(banner.textContent).toContain('2 neue Berichte');

    fireEvent.click(screen.getByText('Neue Entwicklung A'));
    expect(onOpenArticle).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('since-you-left-dismiss'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

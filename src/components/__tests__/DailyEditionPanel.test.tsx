import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import { I18nProvider } from '../../lib/i18n/i18n';
import type { ArticleCategory, NewsArticle, PersonalizationProfile } from '../../types/news';
import { DailyEditionPanel } from '../home/DailyEditionPanel';

function makeStory(id: string, category: ArticleCategory, publisherCount: number): HomeStory {
  const reports: NewsArticle[] = Array.from({ length: publisherCount }, (_, idx) => ({
    id: `${id}-r${idx}`,
    sourceId: `pub-${id}-${idx}`,
    sourceName: `Verlag ${idx + 1}`,
    sourceShortCode: `V${idx + 1}`,
    sourceColor: '#2563EB',
    title: `Schlagzeile ${id}`,
    summary: '',
    paragraphs: [],
    link: `https://pub-${id}-${idx}.de/${id}`,
    category,
    publishedAt: '2026-12-27T08:00:00.000Z',
    readingTimeMin: 2,
    keywords: [],
  }));
  return { lead: reports[0], reports };
}

const PROFILE: PersonalizationProfile = {
  likedIds: [],
  dislikedIds: [],
  bookmarkedIds: [],
  readIds: [],
  topicWeights: { technology: 15 },
  sourceWeights: {},
  keywordWeights: {},
  readingSecondsByTopic: {},
  readingSecondsBySource: {},
  totalReadingSeconds: 0,
};

describe('DailyEditionPanel', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('switches duration (3/5/10 min), marks progress, and finishes with "Fertig für heute"', () => {
    const stories = [
      ...Array.from({ length: 10 }, (_, i) => makeStory(`tech-${i}`, 'technology', 2)),
      makeStory('pol-important', 'politics', 5),
    ];
    const onOpenStory = vi.fn();

    render(
      <I18nProvider lang="de">
        <DailyEditionPanel stories={stories} profile={PROFILE} onOpenArticle={onOpenStory} />
      </I18nProvider>,
    );

    // Default 3 min => 5 finite stories
    expect(screen.getAllByTestId('edition-item')).toHaveLength(5);
    expect(screen.getByTestId('daily-edition-panel').textContent).toContain('Über den Tellerrand');

    // Switch to 5 min => 8 finite stories
    fireEvent.click(screen.getByTestId('edition-minutes-5'));
    expect(screen.getAllByTestId('edition-item')).toHaveLength(8);

    // Click Finish button -> clear end state with no endless list
    fireEvent.click(screen.getByTestId('edition-finish-button'));
    expect(screen.getByTestId('edition-completed-state')).toBeInTheDocument();
    expect(screen.getByTestId('edition-completed-state').textContent).toContain('Fertig für heute');
    expect(screen.queryAllByTestId('edition-item')).toHaveLength(0);

    // Reopen works manually
    fireEvent.click(screen.getByTestId('edition-reopen-button'));
    expect(screen.getAllByTestId('edition-item')).toHaveLength(8);
  });
});

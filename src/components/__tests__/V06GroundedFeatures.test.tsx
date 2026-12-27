import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiConfig';
import { I18nProvider } from '../../lib/i18n/i18n';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import { followStory, writeFollowedStories } from '../../lib/stories/followedStories';
import type { NewsArticle } from '../../types/news';
import { ArticlePerspectives } from '../reader/ArticlePerspectives';
import { ReaderSummaryDialog } from '../reader/ReaderSummaryDialog';
import { StoryDetailModal } from '../story/StoryDetailModal';

const baseArticle = (id: string, sourceName: string, title: string, publishedAt: string, summary = title): NewsArticle => ({
  id,
  sourceId: sourceName.toLowerCase().replace(/\s+/g, '-'),
  sourceName,
  sourceShortCode: sourceName.slice(0, 2).toUpperCase(),
  sourceColor: '#123456',
  title,
  summary,
  paragraphs: [summary],
  link: `https://example.org/${id}`,
  category: 'economy',
  publishedAt,
  readingTimeMin: 2,
  keywords: ['strom', 'energie'],
});

describe('v0.6.0 grounded AI UI features', () => {
  it('renders zero-AI side-by-side headline & lead comparison when no cloud key is set', () => {
    const a1 = baseArticle('a1', 'Tagesschau', 'Strompreis sinkt spürbar', '2026-12-27T10:00:00Z', 'Erster Lead');
    const a2 = baseArticle('a2', 'ZDFheute', 'Tarife für Haushalte fallen', '2026-12-27T11:00:00Z', 'Zweiter Lead');
    render(
      <I18nProvider lang="de">
        <ArticlePerspectives articles={[a1, a2]} config={DEFAULT_AI_CONFIG} hasBYOKKey={false} />
      </I18nProvider>,
    );
    expect(screen.getByTestId('perspectives-zero-ai')).toBeInTheDocument();
    expect(screen.getByText('Strompreis sinkt spürbar')).toBeInTheDocument();
    expect(screen.getByText('Tarife für Haushalte fallen')).toBeInTheDocument();
  });

  it('shows "Was ist neu?" in StoryDetailModal when a followed story has newer reports', () => {
    localStorage.clear();
    const older = baseArticle('old-1', 'Tagesschau', 'Erster Bericht', '2026-12-27T08:00:00Z');
    const newer = baseArticle('new-1', 'ZEIT ONLINE', 'Neues Update aus Berlin', '2026-12-27T12:00:00Z');
    const entries = followStory([], { lead: older, reports: [older] }, { nowMs: Date.parse('2026-12-27T09:00:00Z') });
    writeFollowedStories(entries);

    render(
      <I18nProvider lang="de">
        <StoryDetailModal
          story={{ lead: older, reports: [newer, older] }}
          onOpenReport={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    const whatsNew = screen.getByTestId('story-whats-new');
    expect(whatsNew).toBeInTheDocument();
    expect(whatsNew.textContent).toContain('Neues Update aus Berlin');
  });

  it('supports grounded term explanation and inline consent prompt in ReaderSummaryDialog', () => {
    const article = baseArticle(
      'art-1',
      'Tagesschau',
      'Merit-Order erklärt',
      '2026-12-27T10:00:00Z',
      'Der Strompreis folgt der Merit-Order, bei der das teuerste Kraftwerk den Marktpreis setzt.',
    );
    const onRunBYOK = vi.fn();
    render(
      <I18nProvider lang="de">
        <ReaderSummaryDialog
          dialogRef={createRef<HTMLDialogElement>()}
          article={article}
          originalParagraphs={article.paragraphs}
          perspectiveArticles={[article]}
          aiConfig={{ ...DEFAULT_AI_CONFIG, provider: 'google', apiKey: 'test-key' }}
          aiLoading={false}
          aiResult={null}
          aiError="ai_consent_required"
          hasBYOKKey={true}
          deviceSummary={false}
          style="highlights"
          showSummary={true}
          priorCoverage={[]}
          contextBullets={null}
          contextLoading={false}
          contextError={false}
          loadingFullText={false}
          copy={getReaderCopy('de')}
          onChangeStyle={vi.fn()}
          onRunBYOK={onRunBYOK}
          onOpenAISettings={vi.fn()}
          onLoadContext={vi.fn()}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    // Inline consent prompt is visible with word estimate and triggers allow + re-run
    expect(screen.getByTestId('inline-consent-prompt')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('inline-consent-allow'));
    expect(onRunBYOK).toHaveBeenCalledTimes(1);

    // Explain term hit + miss
    const input = screen.getByTestId('explain-term-input');
    fireEvent.change(input, { target: { value: 'Merit-Order' } });
    fireEvent.click(screen.getByTestId('explain-term-submit'));
    expect(screen.getByTestId('explain-term-result').textContent).toContain('Merit-Order');

    fireEvent.change(input, { target: { value: 'Quantenfeld' } });
    fireEvent.click(screen.getByTestId('explain-term-submit'));
    expect(screen.getByTestId('explain-term-result').textContent).toBe('Im Text nicht erklärt');
  });

  it('unlocks Questions tab and local context without any API key or Gemini Nano', async () => {
    const article = baseArticle(
      'art-local',
      'Tagesschau',
      'Solaranlage am Bahnhof',
      '2026-12-27T10:00:00Z',
      'Seit 2024 speist die neue Solaranlage jährlich 450 Megawattstunden ins Netz ein.',
    );
    const onLoadContext = vi.fn();
    render(
      <I18nProvider lang="de">
        <ReaderSummaryDialog
          dialogRef={createRef<HTMLDialogElement>()}
          article={article}
          originalParagraphs={article.paragraphs}
          perspectiveArticles={[article]}
          aiConfig={{ ...DEFAULT_AI_CONFIG, provider: 'device', apiKey: '' }}
          aiLoading={false}
          aiResult={null}
          aiError={null}
          hasBYOKKey={false}
          deviceSummary={false}
          style="highlights"
          showSummary={true}
          priorCoverage={[]}
          contextBullets={null}
          contextLoading={false}
          contextError={false}
          loadingFullText={false}
          copy={getReaderCopy('de')}
          onChangeStyle={vi.fn()}
          onRunBYOK={vi.fn()}
          onOpenAISettings={vi.fn()}
          onLoadContext={onLoadContext}
          onOpenArticle={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );

    // Local context button is available without cloud key
    const ctxBtn = screen.getByTestId('reader-context-load');
    expect(ctxBtn).toBeInTheDocument();
    fireEvent.click(ctxBtn);
    expect(onLoadContext).toHaveBeenCalledTimes(1);

    // Questions tab is unlocked with explicit "Lokal (ohne KI)" badge
    fireEvent.click(screen.getByRole('button', { name: 'Fragen', hidden: true }));
    expect(screen.getByTestId('local-no-ai-badge')).toHaveTextContent('Lokal (ohne KI)');

    const qInput = screen.getByTestId('article-question-input');
    fireEvent.change(qInput, { target: { value: 'Wie viel Megawattstunden?' } });
    fireEvent.click(screen.getByTestId('article-question-submit'));
    expect((await screen.findAllByText(/450 Megawattstunden/)).length).toBeGreaterThanOrEqual(1);
  });
});

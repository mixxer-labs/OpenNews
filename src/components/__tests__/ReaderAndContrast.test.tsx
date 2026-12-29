import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../lib/i18n/i18n';
import { DEFAULT_AI_CONFIG } from '../../lib/ai/aiClient';
import { DEFAULT_TTS_CONFIG } from '../../lib/audio/ttsClient';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import { notifyUpdateAvailable, dismissPwaUpdate } from '../../lib/platform/pwaUpdates';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import { getSettingsCopy } from '../../lib/i18n/settingsCopy';
import { createDefaultProfile } from '../../lib/search/personalization';
import { DEFAULT_PREFERENCES } from '../../lib/storage/preferences';
import { followStory, writeFollowedStories } from '../../lib/stories/followedStories';
import { DailyEditionPanel } from '../home/DailyEditionPanel';
import { HomeHeader } from '../home/HomeHeader';
import { ArticlePerspectives } from '../reader/ArticlePerspectives';
import { ArticleQuestions } from '../reader/ArticleQuestions';
import { ArticleReaderModal } from '../reader/ArticleReaderModal';
import { ReaderHeader } from '../reader/ReaderHeader';
import { SavedView } from '../saved/SavedView';
import { ProfileView } from '../settings/Preferences';
import { PrivacyPage } from '../settings/PrivacyPage';
import { PWAUpdateBanner } from '../settings/PWAInstallButton';
import { SettingsAISection } from '../settings/SettingsAISection';
import { SettingsTTSSection } from '../settings/SettingsTTSSection';
import { SourceCard } from '../sources/SourceCard';
import { StoryDetailModal } from '../story/StoryDetailModal';
import type { NewsArticle, NewsSource } from '../../types/news';

vi.mock('../../lib/ai/aiClient', async () => {
  const actual = await vi.importActual<typeof import('../../lib/ai/aiClient')>('../../lib/ai/aiClient');
  return {
    ...actual,
    testAIConnection: vi.fn().mockResolvedValue({ ok: true, message: 'Verbunden' }),
  };
});

vi.mock('../../lib/audio/ttsClient', async () => {
  const actual = await vi.importActual<typeof import('../../lib/audio/ttsClient')>('../../lib/audio/ttsClient');
  return {
    ...actual,
    synthesizeSpeechBlob: vi.fn().mockRejectedValue(new Error('Offline')),
  };
});

const sampleArticle: NewsArticle = {
  id: 'reader-escape-1',
  title: 'Testartikel für Escape-Verhalten',
  summary: 'Kurze Zusammenfassung für den Tastaturtest.',
  paragraphs: ['Erster Absatz mit genug Inhalt für die Leseansicht.', 'Zweiter Absatz für die Prüfung.'],
  link: 'https://example.org/test-escape',
  sourceId: 'tagesschau',
  sourceName: 'Tagesschau',
  sourceShortCode: 'TS',
  sourceColor: '#1D4ED8',
  category: 'politics',
  publishedAt: new Date().toISOString(),
  readingTimeMin: 3,
  keywords: ['politik'],
};

function ReaderHarness({ onClosed }: { onClosed: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <I18nProvider lang="de">
      <button type="button" data-testid="opener" onClick={() => setOpen(true)}>
        Öffnen
      </button>
      {open && (
        <ArticleReaderModal
          article={sampleArticle}
          allArticles={[sampleArticle]}
          perspectiveArticles={[]}
          sourceLanguage="de"
          translate={false}
          backgroundPlayback={false}
          reducedMotion={true}
          isBookmarked={false}
          isLiked={false}
          isDisliked={false}
          inQueue={false}
          highlights={[]}
          aiConfig={DEFAULT_AI_CONFIG}
          ttsConfig={DEFAULT_TTS_CONFIG}
          textScale="normal"
          fontFamily="sans"
          theme="light"
          newspaperMode={false}
          onTextScale={vi.fn()}
          onFontFamily={vi.fn()}
          onTheme={vi.fn()}
          onNewspaperMode={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          onToggleDislike={vi.fn()}
          onToggleQueue={vi.fn()}
          onAddHighlight={vi.fn()}
          onOpenArticle={vi.fn()}
          onPlayRelatedAudio={vi.fn()}
          onRecordReadingDuration={vi.fn()}
          onOpenAISettings={vi.fn()}
          showSummary={false}
          onOpenSummary={vi.fn()}
          onClose={() => {
            setOpen(false);
            onClosed();
          }}
        />
      )}
    </I18nProvider>
  );
}

describe('Issues #357/#358/#359 Reader Escape & contrast', () => {
  it('closes the share-card layer before closing the reader on Escape', () => {
    const onClosed = vi.fn();
    render(<ReaderHarness onClosed={onClosed} />);
    const opener = screen.getByTestId('opener');
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const details = document.querySelector('details.reader-menu') as HTMLDetailsElement;
    const menuSummary = details.querySelector('summary') as HTMLElement;
    details.open = true;
    fireEvent.click(screen.getByTestId('reader-share-card-btn'));
    expect(details.open).toBe(false);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClosed).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.activeElement).toBe(menuSummary);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);
  });
  afterEach(() => {
    dismissPwaUpdate();
  });

  it('closes sub-popovers before closing the reader on Escape and restores focus to opener', () => {
    const onClosed = vi.fn();
    render(<ReaderHarness onClosed={onClosed} />);

    const opener = screen.getByTestId('opener');
    opener.focus();
    expect(document.activeElement).toBe(opener);
    fireEvent.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zurück' }));

    // Open typography popover -> first Escape closes popover only & focuses trigger
    const typographyBtn = screen.getByRole('button', { name: 'Schriftbild anpassen' });
    fireEvent.click(typographyBtn);
    expect(screen.getByTestId('reader-typography-popover')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('reader-typography-popover')).not.toBeInTheDocument();
    expect(onClosed).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(typographyBtn);

    // Open menu <details> -> Escape closes menu only & focuses summary
    const details = document.querySelector('details.reader-menu') as HTMLDetailsElement;
    const menuSummary = details.querySelector('summary') as HTMLElement;
    details.open = true;
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(details.open).toBe(false);
    expect(onClosed).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(menuSummary);

    // Next Escape closes the reader modal and restores focus to opener
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(opener);
  });

  it('uses high-contrast --accent-ink text on PWAUpdateBanner reload button', () => {
    notifyUpdateAvailable(vi.fn());
    render(
      <I18nProvider lang="de">
        <PWAUpdateBanner />
      </I18nProvider>,
    );
    const banner = screen.getByTestId('pwa-update-banner');
    const reloadBtn = banner.querySelector('button.bg-\\[var\\(--accent\\)\\]');
    expect(reloadBtn).not.toBeNull();
    expect(reloadBtn?.className).toContain('text-[var(--accent-ink)]');
    expect(reloadBtn?.className).not.toContain('text-white');
  });

  it('uses WCAG AA emerald-700/rose-700 status colors in AI and TTS settings', async () => {
    render(
      <I18nProvider lang="de">
        <SettingsAISection
          aiConfig={{ ...DEFAULT_AI_CONFIG, provider: 'openai', apiKey: 'test-key' }}
          onUpdateAIConfig={vi.fn()}
          onResetAlgorithm={vi.fn()}
        />
        <SettingsTTSSection
          ttsConfig={{ ...DEFAULT_TTS_CONFIG, provider: 'openai', apiKey: 'test-key' }}
          aiConfig={DEFAULT_AI_CONFIG}
          onUpdateTTSConfig={vi.fn()}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'KI-Verbindung testen' }));
    const aiStatus = await screen.findByText('Verbunden');
    expect(aiStatus.className).toContain('text-emerald-700');
    expect(aiStatus.className).toContain('dark:text-emerald-400');

    fireEvent.click(screen.getByRole('button', { name: 'Stimme testen' }));
    await waitFor(() => {
      const ttsErr = screen.getByText(/Offline/i);
      expect(ttsErr.className).toContain('text-rose-700');
      expect(ttsErr.className).toContain('dark:text-rose-400');
    });
  });

  it('localizes reader UI components across EN, FR, ES, IT, and PT without German leaks', () => {
    const germanSnippets = [
      'Perspektiven vergleichen',
      'Frag den Artikel',
      'Deine Frage',
      'Übersetzung wird vorbereitet',
      'Übersetzung gerade nicht verfügbar',
      'Deutsch anzeigen',
      'Original anzeigen',
      'Artikel lesen:',
    ];
    for (const lang of ['en', 'fr', 'es', 'it', 'pt'] as const) {
      const copy = getReaderCopy(lang);
      const { container, unmount } = render(
        <I18nProvider lang={lang}>
          <ReaderHeader
            article={sampleArticle}
            title={sampleArticle.title}
            kicker="Politics"
            newspaperMode={false}
            effectiveSerif={false}
            readingMinutes={3}
            offlineSaved={false}
            registerBlockNode={() => () => {}}
            translate={true}
            translationError={false}
            hasTranslation={true}
            showOriginal={true}
            onToggleOriginal={vi.fn()}
            resumeBannerPct={null}
            onBackToTop={vi.fn()}
            onDismissResumeBanner={vi.fn()}
            copy={copy}
          />
          <ArticlePerspectives articles={[sampleArticle]} config={DEFAULT_AI_CONFIG} />
          <ArticleQuestions article={sampleArticle} config={DEFAULT_AI_CONFIG} disabled={false} />
        </I18nProvider>,
      );

      const text = container.textContent ?? '';
      for (const snippet of germanSnippets) {
        expect(text, `German leak "${snippet}" found in ${lang}`).not.toContain(snippet);
        expect(copy.readArticleAria('Test'), `German leak in aria for ${lang}`).not.toContain('Artikel lesen:');
      }
      expect(text).toContain(copy.showTranslated);
      expect(text).toContain(copy.perspectivesCompare);
      expect(text).toContain(copy.questionsTitle);
      unmount();
    }
  });
});

function makeSource(id: string, name: string): NewsSource {
  return {
    id,
    name,
    url: `https://example.org/${id}.xml`,
    format: 'rss',
    category: 'politics',
    description: `${name} feed`,
    language: 'de',
    region: 'DE',
    accentColor: '#1D4ED8',
    shortCode: 'TS',
    isCustom: true,
    subscribed: true,
  };
}

describe('Track E UI polish, contrast & empty-state actions', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('uses --accent-ink instead of text-white on active density, calm-mode topic, and story alert controls', () => {
    const story: HomeStory = { lead: sampleArticle, reports: [sampleArticle] };
    writeFollowedStories(followStory([], story, { nowMs: Date.parse('2026-12-27T09:00:00Z') }));

    const { container } = render(
      <I18nProvider lang="de">
        <HomeHeader
          hasActiveSources={true}
          isLoading={false}
          selectedCategory="today"
          onSelectCategory={vi.fn()}
          onResetTopicFilter={vi.fn()}
          briefingPlaying={false}
          smartFeeds={[]}
          activeSmartFeed={null}
          offlinePackProgress={null}
          feedDensity="comfortable"
          onChangeDensity={vi.fn()}
          onRefresh={async () => {}}
        />
        <PrivacyPage
          supportEmail=""
          sourceUrl="https://github.com/mixxermannipro/OpenNews"
          privacyUrl="https://opennews-app.pages.dev/datenschutz/"
          imprintUrl="https://opennews-app.pages.dev/impressum/"
          allowDirectFetch={false}
          backupControls={<div />}
          preferences={{
            ...DEFAULT_PREFERENCES,
            calmMode: { enabled: true, stressKeywords: [], dampenedTopics: ['politics'] },
          }}
          onPreferences={vi.fn()}
          onTheme={vi.fn()}
          onFontFamily={vi.fn()}
          recommendedStatus=""
          onSetRecommendedStatus={vi.fn()}
          copy={getSettingsCopy('de')}
        />
        <StoryDetailModal story={story} onOpenReport={vi.fn()} onClose={vi.fn()} />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByTestId('home-more-menu-btn'));
    const activeDensity = screen.getByTestId('density-option-comfortable');
    expect(activeDensity.className).toContain('text-[var(--accent-ink)]');
    expect(activeDensity.className).not.toContain('text-white');

    const calmTopic = screen.getByTestId('calm-mode-topic-politics');
    expect(calmTopic.className).toContain('text-[var(--accent-ink)]');
    expect(calmTopic.className).not.toContain('text-white');

    const alertBtn = screen.getByTestId('story-follow-alert-button');
    fireEvent.click(alertBtn);
    expect(alertBtn.className).toContain('text-[var(--accent-ink)]');
    expect(alertBtn.className).not.toContain('text-white');

    expect(container.querySelectorAll('.bg-\\[var\\(--accent\\)\\].text-white')).toHaveLength(0);
  });

  it('uses WCAG AA rose-700/rose-400 for failing source health and edit errors', () => {
    const src = makeSource('custom-1', 'Testquelle');
    render(
      <I18nProvider lang="de">
        <SourceCard
          source={src}
          isEditing={true}
          editDraft={{ name: '', url: 'invalid', category: 'politics' }}
          editError="Ungültige URL"
          healthText="Nicht erreichbar"
          isFailing={true}
          isRetrying={false}
          fullTextEnabled={false}
          onToggleSource={vi.fn()}
          onRetrySource={vi.fn()}
          onToggleEdit={vi.fn()}
          onChangeDraft={vi.fn()}
          onSaveEdit={vi.fn()}
          onCancelEdit={vi.fn()}
          onRemoveCustomSource={vi.fn()}
        />
      </I18nProvider>,
    );

    const health = screen.getByText('Nicht erreichbar');
    expect(health.className).toContain('text-rose-700');
    expect(health.className).toContain('dark:text-rose-400');

    const alert = screen.getByRole('alert');
    expect(alert.className).toContain('text-rose-700');
    expect(alert.className).toContain('dark:text-rose-400');
  });

  it('exposes reset-filters action for filtered-to-empty states in SavedView', () => {
    const article: NewsArticle = { ...sampleArticle, id: 'bm-1', title: 'Haushaltsbericht' };
    render(
      <I18nProvider lang="de">
        <SavedView
          aiConfig={DEFAULT_AI_CONFIG}
          initialPage="bookmarks"
          history={[]}
          articles={[article]}
          queueArticles={[article]}
          highlights={[{
            id: 'hl-1',
            articleId: 'bm-1',
            articleTitle: 'Haushaltsbericht',
            articleLink: 'https://example.org/bm-1',
            sourceName: 'tagesschau.de',
            quote: 'Ein wichtiges Zitat.',
            createdAt: '2026-12-27T08:00:00.000Z',
          }]}
          sources={[makeSource('tagesschau', 'tagesschau.de')]}
          profile={{ ...createDefaultProfile(), bookmarkedIds: ['bm-1'] }}
          onOpenArticle={vi.fn()}
          onToggleBookmark={vi.fn()}
          onToggleLike={vi.fn()}
          onRemoveFromQueue={vi.fn()}
          onRemoveHighlight={vi.fn()}
          onClearHistory={async () => {}}
        />
      </I18nProvider>,
    );

    const searchInput = screen.getByRole('searchbox');
    fireEvent.change(searchInput, { target: { value: 'zzzz-no-match' } });
    fireEvent.click(screen.getByTestId('saved-reset-filters-btn'));
    expect(searchInput).toHaveValue('');
    expect(screen.getAllByText('Haushaltsbericht').length).toBeGreaterThan(0);

    fireEvent.change(searchInput, { target: { value: 'zzzz-no-match' } });
    fireEvent.click(screen.getByRole('button', { name: /Warteschlange/ }));
    expect(screen.getByTestId('saved-queue-reset-filters-btn')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Zitate/ }));
    expect(screen.getByTestId('saved-quotes-reset-filters-btn')).toBeInTheDocument();
  });

  it('offers clear-search action when settings search yields zero hits', () => {
    render(
      <I18nProvider lang="de">
        <ProfileView
          page="preferences"
          onPage={vi.fn()}
          onBack={vi.fn()}
          onSaved={vi.fn()}
          onHistory={vi.fn()}
          onSources={vi.fn()}
          onAudio={vi.fn()}
          onAI={vi.fn()}
          onNotifications={vi.fn()}
          backupControls={<div />}
          autoTranslate={false}
          onAutoTranslate={vi.fn()}
          theme="light"
          onTheme={vi.fn()}
          preferences={DEFAULT_PREFERENCES}
          onPreferences={vi.fn()}
          fontFamily="sans"
          onFontFamily={vi.fn()}
          aiConfig={DEFAULT_AI_CONFIG}
          onUpdateAIConfig={vi.fn()}
          ttsConfig={DEFAULT_TTS_CONFIG}
          onUpdateTTSConfig={vi.fn()}
        />
      </I18nProvider>,
    );

    const input = screen.getByTestId('settings-search-input');
    fireEvent.change(input, { target: { value: 'zzzz-unknown-setting' } });
    const clearBtn = screen.getByTestId('settings-search-clear-btn');
    fireEvent.click(clearBtn);
    expect(input).toHaveValue('');
    expect(screen.getByTestId('settings-developer-drawer')).toBeInTheDocument();
  });

  it('exposes ARIA progressbar semantics on DailyEditionPanel', () => {
    const stories: HomeStory[] = [1, 2, 3].map(i => {
      const a: NewsArticle = { ...sampleArticle, id: `e-${i}`, title: `Edition Story ${i}` };
      return { lead: a, reports: [a] };
    });

    render(
      <I18nProvider lang="de">
        <DailyEditionPanel stories={stories} profile={createDefaultProfile()} onOpenArticle={vi.fn()} />
      </I18nProvider>,
    );

    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuemin', '0');
    expect(progressbar).toHaveAttribute('aria-valuemax', '100');
    expect(progressbar).toHaveAttribute('aria-valuenow', '0');
    expect(progressbar).toHaveAttribute('aria-label', '0 von 3 gelesen');
  });
});

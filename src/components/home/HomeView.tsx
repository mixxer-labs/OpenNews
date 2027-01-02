import React, { lazy, Suspense, useMemo, useState } from 'react';
import { ArrowDown, LoaderCircle } from 'lucide-react';
import type { NewsArticle, NewsCategory, NewsSource, PersonalizationProfile } from '../../types/news';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import type { UserRegion } from '../../lib/i18n/regionFormat';
import type { CalmModePreferences, FeedDensity, HomeTab } from '../../lib/storage/preferences';
import { selectHomeStarterPacks } from '../../lib/feeds/feedRefresh';
import type { ReadingProgressEntry } from '../../lib/reader/readerExtras';
import { STARTER_PACKS } from '../../lib/feeds/catalog';
import { useI18n } from '../../lib/i18n/i18n';
import type { SmartFeed } from '../../lib/search/smartFeeds';
import type { OfflinePackProgress } from '../../lib/reader/offlinePack';
import { HomeFeedEmptyState, HomeNoSourcesState } from './HomeEmptyStates';
import { HomeFeedList } from './HomeFeedList';
import { HomeFeedToolbar } from './HomeFeedToolbar';
import { HomeHeader } from './HomeHeader';
import { useHomeStories } from './useHomeStories';

const SmartFeedModal = lazy(() =>
  import('./SmartFeedModal').then(m => ({ default: m.SmartFeedModal })),
);
const DesktopReadingPane = lazy(() =>
  import('./DesktopReadingPane').then(m => ({ default: m.DesktopReadingPane })),
);

interface HomeViewProps {
  stories: HomeStory[];
  hasActiveSources: boolean;
  showHero: boolean;
  onOpenBriefing?: () => void;
  onPlayBriefing?: () => void;
  briefingPlaying?: boolean;
  selectedCategory: HomeTab;
  onSelectCategory: (cat: HomeTab) => void;
  profile: PersonalizationProfile;
  readingQueueIds?: string[];
  readingProgress?: Record<string, ReadingProgressEntry>;
  isLoading: boolean;
  lastUpdatedAt?: number | null;
  pendingNewCount?: number;
  onApplyPending?: () => void;
  onRefresh: (force?: boolean) => Promise<void>;
  onOpenSources: () => void;
  onApplyStarterPack: (sourceIds: readonly string[]) => void;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onOpenStory?: (story: HomeStory) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleQueue?: (article: NewsArticle) => void;
  onToggleRead?: (article: NewsArticle) => void;
  onMarkAllRead?: (articleIds: string[]) => void;
  failedSourceCount?: number;
  onOpenFailedSources?: () => void;
  onDismissLessLikeThis?: (article: NewsArticle) => void;
  onOpenDiscover?: () => void;
  shortcutsSuspended?: boolean;
  selectedTopics?: readonly NewsCategory[];
  allArticles?: NewsArticle[];
  sources?: NewsSource[];
  smartFeeds?: SmartFeed[];
  activeSmartFeedId?: string | null;
  onSelectSmartFeed?: (id: string | null) => void;
  onSaveSmartFeed?: (feed: SmartFeed) => void;
  onDeleteSmartFeed?: (id: string) => void;
  offlineLinks?: ReadonlySet<string>;
  offlinePackProgress?: OfflinePackProgress | null;
  offlinePackStatus?: string;
  onDownloadOfflinePack?: () => void;
  onCancelOfflinePack?: () => void;
  mutedSourceIds?: ReadonlySet<string>;
  onMuteSource?: (sourceId: string, sourceName: string) => void;
  userRegion?: UserRegion;
  hidePaywalled?: boolean;
  onToggleHidePaywalled?: () => void;
  hideMedia?: boolean;
  onToggleHideMedia?: () => void;
  calmMode?: CalmModePreferences;
  feedDensity?: FeedDensity;
  onChangeDensity?: (density: FeedDensity) => void;
}

export const HomeView: React.FC<HomeViewProps> = React.memo(function HomeView({
  stories,
  hasActiveSources,
  showHero,
  onOpenBriefing,
  onPlayBriefing,
  briefingPlaying = false,
  selectedCategory,
  onSelectCategory,
  profile,
  readingQueueIds = [],
  readingProgress = {},
  isLoading,
  lastUpdatedAt,
  pendingNewCount = 0,
  onApplyPending,
  onRefresh,
  onOpenSources,
  onApplyStarterPack,
  onOpenArticle,
  onOpenStory,
  onToggleBookmark,
  onToggleLike,
  onToggleQueue,
  onToggleRead,
  onMarkAllRead,
  failedSourceCount = 0,
  onOpenFailedSources,
  onDismissLessLikeThis,
  onOpenDiscover,
  shortcutsSuspended = false,
  selectedTopics = [],
  allArticles = [],
  sources = [],
  smartFeeds = [],
  activeSmartFeedId = null,
  onSelectSmartFeed,
  onSaveSmartFeed,
  onDeleteSmartFeed,
  offlineLinks,
  offlinePackProgress = null,
  offlinePackStatus = '',
  onDownloadOfflinePack,
  onCancelOfflinePack,
  mutedSourceIds,
  onMuteSource,
  userRegion,
  hidePaywalled = false,
  onToggleHidePaywalled,
  hideMedia = false,
  onToggleHideMedia,
  calmMode,
  feedDensity = 'comfortable',
  onChangeDensity,
}: HomeViewProps) {
  const { lang, t } = useI18n();
  const [smartModalOpen, setSmartModalOpen] = useState(false);
  const [editingSmartFeed, setEditingSmartFeed] = useState<SmartFeed | null>(null);

  const quickPacks = useMemo(
    () => selectHomeStarterPacks(STARTER_PACKS, lang, 4),
    [lang],
  );

  const hasDisplayableFeed = hasActiveSources || stories.length > 0;

  const state = useHomeStories({
    stories,
    hasActiveSources: hasDisplayableFeed,
    showHero,
    selectedCategory,
    profile,
    readingQueueIds,
    isLoading,
    onRefresh,
    onOpenArticle,
    onToggleBookmark,
    onDismissLessLikeThis,
    shortcutsSuspended,
    selectedTopics,
    allArticles,
    sources,
    smartFeeds,
    activeSmartFeedId,
    offlineLinks,
    mutedSourceIds,
    userRegion,
    hidePaywalled,
    calmMode,
  });

  const openEditSmartFeed = (feed: SmartFeed) => {
    setEditingSmartFeed(feed);
    setSmartModalOpen(true);
  };

  return (
    <section
      aria-label={t('homeAria')}
      className="screen-entry space-y-5"
      onTouchStart={state.handleTouchStart}
      onTouchMove={state.handleTouchMove}
      onTouchEnd={state.handleTouchEnd}
      onTouchCancel={state.resetPull}
    >
      <div className="relative">
        <p className="sr-only" role="status">
          {state.gestureRefresh || isLoading ? t('refreshing') : ''}
        </p>
        <div
          ref={state.pullIndicator}
          className="pull-indicator"
          data-refreshing={state.gestureRefresh}
          aria-hidden="true"
        >
          {state.gestureRefresh ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowDown size={17} />}
        </div>

        <div ref={state.feedBody} className="pull-content space-y-2.5 sm:space-y-5">
          <HomeHeader
            hasActiveSources={hasDisplayableFeed}
            isLoading={isLoading}
            lastUpdatedAt={lastUpdatedAt}
            selectedCategory={selectedCategory}
            onSelectCategory={onSelectCategory}
            onResetTopicFilter={() => state.setTopicFilter('all')}
            onOpenBriefing={onOpenBriefing}
            briefingPlaying={briefingPlaying}
            smartFeeds={smartFeeds}
            activeSmartFeed={state.activeSmartFeed}
            onSelectSmartFeed={onSelectSmartFeed}
            onCreateSmartFeed={onSaveSmartFeed ? () => { setEditingSmartFeed(null); setSmartModalOpen(true); } : undefined}
            offlineLinks={offlineLinks}
            offlinePackProgress={offlinePackProgress}
            onDownloadOfflinePack={onDownloadOfflinePack}
            onCancelOfflinePack={onCancelOfflinePack}
            feedDensity={feedDensity}
            onChangeDensity={onChangeDensity}
            hideMedia={hideMedia}
            onToggleHideMedia={onToggleHideMedia}
            desktopPaneOpen={Boolean(state.previewArticle)}
            onToggleDesktopPane={hasDisplayableFeed && state.visibleArticles.length > 0 ? state.togglePreviewPane : undefined}
            onRefresh={onRefresh}
          />

          {!hasDisplayableFeed ? (
            <HomeNoSourcesState
              quickPacks={quickPacks}
              onOpenSources={onOpenSources}
              onApplyStarterPack={onApplyStarterPack}
            />
          ) : (
            <>
              <HomeFeedToolbar
                isLoading={isLoading}
                isToday={state.isToday}
                isForYou={state.isForYou}
                showForYouOnboarding={state.showForYouOnboarding}
                viewDescription={state.viewDescription}
                selectedTopics={selectedTopics}
                activeSmartFeed={state.activeSmartFeed}
                activeTopic={state.activeTopic}
                activeUserRegion={state.activeUserRegion}
                visibleTopics={state.visibleTopics}
                availableTopicsCount={state.availableTopics.length}
                hiddenTopicCount={state.hiddenTopicCount}
                topicsExpanded={state.topicsExpanded}
                unreadOnly={state.unreadOnly}
                unreadCountInScope={state.unreadCountInScope}
                readCountInScope={state.readCountInScope}
                filteredStories={state.filteredStories}
                hasPaywalledInScope={state.hasPaywalledInScope}
                hidePaywalled={hidePaywalled}
                visibleArticlesCount={state.visibleArticles.length}
                failedSourceCount={failedSourceCount}
                pendingNewCount={pendingNewCount}
                offlinePackProgress={offlinePackProgress}
                offlinePackStatus={offlinePackStatus}
                filterChipLabel={state.filterChipLabel}
                onSelectTopic={state.setTopicFilter}
                onToggleTopicsExpanded={() => state.setTopicsExpanded(prev => !prev)}
                onToggleUnreadOnly={() => state.setUnreadOnly(prev => !prev)}
                onToggleHidePaywalled={onToggleHidePaywalled}
                onMarkAllRead={onMarkAllRead}
                onEditSmartFeed={onSaveSmartFeed ? openEditSmartFeed : undefined}
                onSelectSmartFeed={onSelectSmartFeed}
                onOpenFailedSources={onOpenFailedSources}
                onApplyPending={onApplyPending}
                onCancelOfflinePack={onCancelOfflinePack}
              />

              {state.visibleArticles.length === 0 ? (
                <HomeFeedEmptyState
                  isLoading={isLoading}
                  isToday={state.isToday}
                  showHero={showHero}
                  hidePaywalled={hidePaywalled}
                  topicStoriesCount={state.topicStories.length}
                  paywallFilteredCount={state.paywallFilteredStories.length}
                  unreadOnly={state.unreadOnly}
                  activeSmartFeed={state.activeSmartFeed}
                  selectedCategory={selectedCategory}
                  onToggleHidePaywalled={onToggleHidePaywalled}
                  onClearUnreadOnly={() => state.setUnreadOnly(false)}
                  onEditSmartFeed={onSaveSmartFeed ? openEditSmartFeed : undefined}
                  onSelectSmartFeed={onSelectSmartFeed}
                  onSelectCategory={onSelectCategory}
                  onRefresh={onRefresh}
                />
              ) : (
                <div className={state.previewArticle ? 'xl:grid xl:grid-cols-[minmax(380px,460px)_1fr] xl:items-start xl:gap-6' : undefined}>
                  <div className="min-w-0">
                    <HomeFeedList
                      batchKey={state.batchKey}
                      compactPane={Boolean(state.previewArticle)}
                      isToday={state.isToday}
                      isLatest={state.isLatest}
                      activeTopic={state.activeTopic}
                      unreadOnly={state.unreadOnly}
                      visibleArticles={state.visibleArticles}
                      filteredStoriesCount={state.filteredStories.length}
                      visibleLimit={state.visibleLimit}
                      lead={state.lead}
                      hasFocusColumn={state.previewArticle ? false : state.hasFocusColumn}
                      focusStories={state.previewArticle ? [] : state.focusStories}
                      streamStories={state.previewArticle ? state.visibleArticles.slice(state.lead ? 1 : 0) : state.streamStories}
                      featured={state.featured}
                      days={state.days}
                      allArticles={allArticles}
                      stories={stories}
                      profile={profile}
                      focusedStoryId={state.focusedStoryId}
                      bookmarkedSet={state.bookmarkedSet}
                      likedSet={state.likedSet}
                      queueSet={state.queueSet}
                      readSet={state.readSet}
                      offlineLinks={offlineLinks}
                      readingProgress={readingProgress}
                      canSwipeDismiss={state.canSwipeDismiss}
                      isStoryRead={state.isStoryRead}
                      explainStory={state.explainStory}
                      onOpenArticle={state.openFromFeed}
                      onOpenStory={onOpenStory}
                      onPlayBriefing={onPlayBriefing}
                      onToggleBookmark={onToggleBookmark}
                      onToggleLike={onToggleLike}
                      onToggleQueue={onToggleQueue}
                      onToggleRead={onToggleRead}
                      onMuteSource={onMuteSource}
                      onDismissLessLikeThis={onDismissLessLikeThis}
                      onShowMore={state.showMore}
                      onOpenDiscover={onOpenDiscover}
                    />
                  </div>
                  {state.previewArticle && (
                    <Suspense fallback={null}>
                      <DesktopReadingPane
                        article={state.previewArticle}
                        onOpenFullReader={state.openFromFeed}
                        onClose={state.closePreviewPane}
                      />
                    </Suspense>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {smartModalOpen && onSaveSmartFeed && (
        <Suspense fallback={null}>
          <SmartFeedModal
            initial={editingSmartFeed}
            sources={sources}
            articles={allArticles.length > 0 ? allArticles : stories.map(story => story.lead)}
            readIds={state.readSet}
            offlineLinks={offlineLinks}
            mutedSourceIds={mutedSourceIds}
            onSave={feed => {
              onSaveSmartFeed(feed);
              onSelectSmartFeed?.(feed.id);
              setSmartModalOpen(false);
              setEditingSmartFeed(null);
            }}
            onDelete={
              editingSmartFeed && onDeleteSmartFeed
                ? id => {
                  onDeleteSmartFeed(id);
                  if (activeSmartFeedId === id) onSelectSmartFeed?.(null);
                  setSmartModalOpen(false);
                  setEditingSmartFeed(null);
                }
                : undefined
            }
            onClose={() => {
              setSmartModalOpen(false);
              setEditingSmartFeed(null);
            }}
          />
        </Suspense>
      )}
    </section>
  );
});

import { AlertTriangle, ArrowUp, CheckCheck, Filter, LoaderCircle, Pencil, X } from 'lucide-react';
import type { ArticleCategory, NewsCategory } from '../../types/news';
import type { UserRegion } from '../../lib/i18n/regionFormat';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import type { OfflinePackProgress } from '../../lib/reader/offlinePack';
import type { SmartFeed } from '../../lib/search/smartFeeds';
import { useI18n } from '../../lib/i18n/i18n';
import { triggerHaptic } from '../../lib/platform/haptics';
import { HomeForYouOnboardingCard } from './HomeEmptyStates';
import { HomeTopicRail, type HomeTopicFilter } from './HomeTopicRail';

interface HomeFeedToolbarProps {
  isLoading: boolean;
  isToday: boolean;
  isForYou: boolean;
  showForYouOnboarding: boolean;
  viewDescription: string;
  selectedTopics: readonly NewsCategory[];
  activeSmartFeed: SmartFeed | null;
  activeTopic: HomeTopicFilter;
  activeUserRegion: UserRegion;
  visibleTopics: readonly ArticleCategory[];
  availableTopicsCount: number;
  hiddenTopicCount: number;
  topicsExpanded: boolean;
  unreadOnly: boolean;
  unreadCountInScope: number;
  readCountInScope: number;
  filteredStories: HomeStory[];
  hasPaywalledInScope: boolean;
  hidePaywalled: boolean;
  visibleArticlesCount: number;
  failedSourceCount: number;
  pendingNewCount: number;
  offlinePackProgress: OfflinePackProgress | null;
  offlinePackStatus: string;
  filterChipLabel: (filter: HomeTopicFilter) => string;
  onSelectTopic: (topic: HomeTopicFilter) => void;
  onToggleTopicsExpanded: () => void;
  onToggleUnreadOnly: () => void;
  onToggleHidePaywalled?: () => void;
  onMarkAllRead?: (articleIds: string[]) => void;
  onEditSmartFeed?: (feed: SmartFeed) => void;
  onSelectSmartFeed?: (id: string | null) => void;
  onOpenFailedSources?: () => void;
  onApplyPending?: () => void;
  onCancelOfflinePack?: () => void;
}

export function HomeFeedToolbar({
  isLoading,
  isToday,
  isForYou,
  showForYouOnboarding,
  viewDescription,
  selectedTopics,
  activeSmartFeed,
  activeTopic,
  activeUserRegion,
  visibleTopics,
  availableTopicsCount,
  hiddenTopicCount,
  topicsExpanded,
  unreadOnly,
  unreadCountInScope,
  readCountInScope,
  filteredStories,
  hasPaywalledInScope,
  hidePaywalled,
  visibleArticlesCount,
  failedSourceCount,
  pendingNewCount,
  offlinePackProgress,
  offlinePackStatus,
  filterChipLabel,
  onSelectTopic,
  onToggleTopicsExpanded,
  onToggleUnreadOnly,
  onToggleHidePaywalled,
  onMarkAllRead,
  onEditSmartFeed,
  onSelectSmartFeed,
  onOpenFailedSources,
  onApplyPending,
  onCancelOfflinePack,
}: HomeFeedToolbarProps) {
  const { t, categoryLabel } = useI18n();
  return (
    <>
      {offlinePackProgress && offlinePackProgress.total > 0 && (
        <div
          role="status"
          data-testid="offline-pack-progress"
          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-xs font-medium text-[var(--ink)] tabular-nums"
        >
          <span className="flex items-center gap-2">
            <LoaderCircle size={14} className="animate-spin text-[var(--accent)]" aria-hidden="true" />
            <span>
              {t('offlinePackDownloading', {
                done: offlinePackProgress.completed,
                total: offlinePackProgress.total,
              })}
            </span>
          </span>
          {onCancelOfflinePack && (
            <button
              type="button"
              onClick={onCancelOfflinePack}
              aria-label={t('cancel')}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
            >
              <X size={13} aria-hidden="true" />
              <span>{t('cancel')}</span>
            </button>
          )}
        </div>
      )}

      {offlinePackStatus && (
        <p role="status" data-testid="offline-pack-status" className="text-xs font-medium text-[var(--accent)]">
          {offlinePackStatus}
        </p>
      )}

      <div className="space-y-2.5">
        {activeSmartFeed ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                <Filter size={14} className="text-[var(--accent)]" aria-hidden="true" />
                <span className="truncate">{activeSmartFeed.name}</span>
                <span className="text-xs font-semibold text-[var(--muted)] tabular-nums">
                  · {filteredStories.length}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {onEditSmartFeed && (
                <button
                  type="button"
                  data-testid="edit-smart-feed-btn"
                  onClick={() => onEditSmartFeed(activeSmartFeed)}
                  className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs"
                >
                  <Pencil size={12} aria-hidden="true" />
                  <span>{t('smartFeedEditBtn')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectSmartFeed?.(null)}
                className="choice-pill inline-flex min-h-9 items-center gap-1 px-3 text-xs"
              >
                <X size={13} aria-hidden="true" />
                <span>{t('close')}</span>
              </button>
            </div>
          </div>
        ) : isToday ? (
          <HomeTopicRail
            activeTopic={activeTopic}
            activeUserRegion={activeUserRegion}
            visibleTopics={visibleTopics}
            availableTopicsCount={availableTopicsCount}
            hiddenTopicCount={hiddenTopicCount}
            topicsExpanded={topicsExpanded}
            unreadOnly={unreadOnly}
            unreadCountInScope={unreadCountInScope}
            readCountInScope={readCountInScope}
            hasMarkAllRead={Boolean(onMarkAllRead)}
            hidePaywalled={hidePaywalled}
            showFreeOnlyToggle={hasPaywalledInScope || hidePaywalled}
            filterChipLabel={filterChipLabel}
            onSelectTopic={onSelectTopic}
            onToggleTopicsExpanded={onToggleTopicsExpanded}
            onMarkAllRead={() => onMarkAllRead?.(filteredStories.flatMap(story => story.reports.map(r => r.id)))}
            onToggleUnreadOnly={onToggleUnreadOnly}
            onToggleHidePaywalled={onToggleHidePaywalled}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[var(--muted)]">
                {isForYou && selectedTopics.length > 0
                  ? t('forYouPersonalizedHint', {
                    topics: selectedTopics.map(topic => categoryLabel(topic)).join(', '),
                  })
                  : viewDescription}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {onToggleHidePaywalled && (hasPaywalledInScope || hidePaywalled) && (
                  <button
                    type="button"
                    data-testid="free-only-toggle"
                    aria-pressed={hidePaywalled}
                    onClick={() => {
                      triggerHaptic('selection');
                      onToggleHidePaywalled();
                    }}
                    className="choice-pill shrink-0 whitespace-nowrap text-xs"
                  >
                    {t('homeFreeOnly')}
                  </button>
                )}
                {onMarkAllRead && unreadCountInScope > 0 && (
                  <button
                    type="button"
                    onClick={() => onMarkAllRead(filteredStories.flatMap(story => story.reports.map(r => r.id)))}
                    className="choice-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs"
                  >
                    <CheckCheck size={14} aria-hidden="true" />
                    {t('homeMarkAllRead')}
                  </button>
                )}
                {(readCountInScope > 0 || unreadOnly) && (
                  <button
                    type="button"
                    aria-pressed={unreadOnly}
                    onClick={onToggleUnreadOnly}
                    className="choice-pill shrink-0 whitespace-nowrap text-xs tabular-nums"
                  >
                    {t('homeUnreadOnly')} · {unreadCountInScope}
                  </button>
                )}
              </div>
            </div>
            {showForYouOnboarding && <HomeForYouOnboardingCard />}
          </div>
        )}
        {failedSourceCount > 0 && onOpenFailedSources && (
          <button
            type="button"
            onClick={onOpenFailedSources}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/15 dark:text-rose-300"
          >
            <AlertTriangle size={13} aria-hidden="true" />
            <span>
              {failedSourceCount === 1
                ? t('homeFailedFeedsNotice', { count: failedSourceCount })
                : t('homeFailedFeedsNotice', { count: failedSourceCount }).replace('Quelle fehlerhaft', 'Quellen fehlerhaft')}
            </span>
          </button>
        )}
        {isLoading && visibleArticlesCount > 0 && (
          <div className="feed-progress-track" role="progressbar" aria-label={t('refreshing')}>
            <div className="feed-progress-bar" />
          </div>
        )}
      </div>

      {pendingNewCount > 0 && onApplyPending && (
        <div className="sticky top-[calc(0.75rem+env(safe-area-inset-top))] z-30 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={onApplyPending}
            className="liquid-glass-dock pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-lg transition active:scale-95"
          >
            <ArrowUp size={15} className="text-[var(--accent)]" aria-hidden="true" />
            {pendingNewCount === 1
              ? t('homeNewOne')
              : t('homeNewMany', { count: pendingNewCount })}
          </button>
        </div>
      )}
    </>
  );
}

import { Layers, Plus, Sparkles } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { HomeTab } from '../../lib/storage/preferences';
import type { StarterPack } from '../../lib/feeds/catalog';
import type { SmartFeed } from '../../lib/search/smartFeeds';
import { ViewStatus } from '../shell/ViewStatus';
import { HomeSkeleton } from './HomeSkeleton';

export function HomeNoSourcesState({
  quickPacks,
  onOpenSources,
  onApplyStarterPack,
}: {
  quickPacks: readonly StarterPack[];
  onOpenSources: () => void;
  onApplyStarterPack: (sourceIds: readonly string[]) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="settings-group space-y-6 p-6 sm:p-8">
      <div className="max-w-xl space-y-2.5">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--control)] text-[var(--accent)]">
          <Layers className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
          {t('homeNoSourcesTitle')}
        </h2>
        <p className="text-sm leading-relaxed text-[var(--muted)]">
          {t('homeNoSourcesDesc')}
        </p>
      </div>

      <div>
        <button type="button" className="primary-action px-6" onClick={onOpenSources}>
          <Layers className="h-4 w-4" aria-hidden="true" />
          {t('homeChooseSources')}
        </button>
      </div>

      <div className="space-y-3 border-t border-[var(--line)] pt-5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          <span>{t('homeStarterPacksHint')}</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {quickPacks.map(pack => (
            <button
              key={pack.id}
              type="button"
              onClick={() => onApplyStarterPack(pack.sourceIds)}
              className="source-pack-card article-card-interactive flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--ink)]">{pack.label}</p>
                <p className="truncate text-xs text-[var(--muted)]">{pack.subtitle}</p>
              </div>
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--control)] text-[var(--ink)]">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HomeForYouOnboardingCard() {
  const { t } = useI18n();
  return (
    <div
      data-testid="for-you-onboarding-card"
      className="settings-group flex items-start gap-3 rounded-2xl p-4"
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--control)] text-[var(--accent)]">
        <Sparkles size={16} aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-1">
        <h2 className="text-sm font-bold text-[var(--ink)]">{t('forYouOnboardingTitle')}</h2>
        <p className="text-xs leading-relaxed text-[var(--muted)]">{t('forYouOnboardingDesc')}</p>
      </div>
    </div>
  );
}

export function HomeFeedEmptyState({
  isLoading,
  isToday,
  showHero,
  hidePaywalled,
  topicStoriesCount,
  paywallFilteredCount,
  unreadOnly,
  activeSmartFeed,
  selectedCategory,
  onToggleHidePaywalled,
  onClearUnreadOnly,
  onEditSmartFeed,
  onSelectSmartFeed,
  onSelectCategory,
  onRefresh,
}: {
  isLoading: boolean;
  isToday: boolean;
  showHero: boolean;
  hidePaywalled: boolean;
  topicStoriesCount: number;
  paywallFilteredCount: number;
  unreadOnly: boolean;
  activeSmartFeed: SmartFeed | null;
  selectedCategory: HomeTab;
  onToggleHidePaywalled?: () => void;
  onClearUnreadOnly: () => void;
  onEditSmartFeed?: (feed: SmartFeed) => void;
  onSelectSmartFeed?: (id: string | null) => void;
  onSelectCategory: (cat: HomeTab) => void;
  onRefresh: (force?: boolean) => Promise<void>;
}) {
  const { t } = useI18n();
  if (isLoading) {
    return (
      <div className="space-y-4">
        <p role="status" className="sr-only">{t('loadingArticles')}</p>
        <HomeSkeleton showHero={isToday && showHero} />
      </div>
    );
  }
  if (hidePaywalled && topicStoriesCount > 0 && paywallFilteredCount === 0) {
    return (
      <ViewStatus
        title={t('homeNoToday')}
        action={onToggleHidePaywalled && (
          <button type="button" className="choice-pill" onClick={onToggleHidePaywalled}>
            {t('homeShowAll')}
          </button>
        )}
      />
    );
  }
  if (unreadOnly && topicStoriesCount > 0) {
    return (
      <ViewStatus
        title={t('homeAllReadTitle')}
        action={(
          <button type="button" className="choice-pill" onClick={onClearUnreadOnly}>
            {t('homeShowAll')}
          </button>
        )}
      />
    );
  }
  if (activeSmartFeed) {
    return (
      <ViewStatus
        title={t('smartFeedEmpty')}
        action={(
          <div className="flex flex-wrap justify-center gap-2">
            {onEditSmartFeed && (
              <button
                type="button"
                className="choice-pill"
                onClick={() => onEditSmartFeed(activeSmartFeed)}
              >
                {t('smartFeedEditBtn')}
              </button>
            )}
            <button type="button" className="choice-pill" onClick={() => onSelectSmartFeed?.(null)}>
              {t('homeShowAll')}
            </button>
          </div>
        )}
      />
    );
  }
  return (
    <ViewStatus
      title={selectedCategory === 'today'
        ? t('homeNoToday')
        : selectedCategory === 'for-you' ? t('homeNoForYou') : t('homeNoLatest')}
      action={selectedCategory !== 'latest' ? (
        <button type="button" className="choice-pill" onClick={() => onSelectCategory('latest')}>{t('homeGoLatest')}</button>
      ) : (
        <button type="button" className="choice-pill" onClick={() => void onRefresh(true)}>{t('retry')}</button>
      )}
    />
  );
}

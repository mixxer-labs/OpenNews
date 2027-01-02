import { CheckCircle2, Clock, Lock } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { NewsArticle, PersonalizationProfile } from '../../types/news';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import type { ReadingProgressEntry } from '../../lib/reader/readerExtras';
import { isLikelyPaywalledArticle } from '../../lib/api/publisherPolicy';
import { countDistinctPublishers } from '../../lib/stories/storyIdentity';
import { useI18n } from '../../lib/i18n/i18n';
import type { HomeTopicFilter } from './HomeTopicRail';
import { ArticleImage } from './ArticleImage';
import { SourceIcon } from '../sources/SourceIcon';
import type { CalmHomeStory } from '../../lib/search/calmMode';
import { CATEGORY_TEXT_STYLES, CompactArticleCard, HeadlineArticleCard, SwipeableArticleCard } from './ArticleCards';
import { StoryClusterDisclosure, uniqueSourcesOf } from './StoryClusterDisclosure';

const DailyBriefingCard = lazy(() =>
  import('./DailyBriefingCard').then(m => ({ default: m.DailyBriefingCard })),
);
const DailyEditionPanel = lazy(() =>
  import('./DailyEditionPanel').then(m => ({ default: m.DailyEditionPanel })),
);
const SinceYouLeftBanner = lazy(() =>
  import('./SinceYouLeftBanner').then(m => ({ default: m.SinceYouLeftBanner })),
);

interface HomeFeedListProps {
  batchKey: string;
  compactPane?: boolean;
  isToday: boolean;
  isLatest: boolean;
  activeTopic: HomeTopicFilter;
  unreadOnly: boolean;
  visibleArticles: HomeStory[];
  filteredStoriesCount: number;
  visibleLimit: number;
  lead?: HomeStory;
  hasFocusColumn: boolean;
  focusStories: HomeStory[];
  streamStories: HomeStory[];
  featured: ReadonlySet<string>;
  days: Map<string, HomeStory[]>;
  allArticles: NewsArticle[];
  stories: HomeStory[];
  profile?: PersonalizationProfile;
  focusedStoryId: string | null;
  bookmarkedSet: ReadonlySet<string>;
  likedSet: ReadonlySet<string>;
  queueSet: ReadonlySet<string>;
  readSet: ReadonlySet<string>;
  offlineLinks?: ReadonlySet<string>;
  readingProgress: Record<string, ReadingProgressEntry>;
  canSwipeDismiss: boolean;
  isStoryRead: (story: HomeStory) => boolean;
  explainStory: (story: HomeStory) => string | undefined;
  onOpenArticle: (article: NewsArticle) => void;
  onOpenStory?: (story: HomeStory) => void;
  onPlayBriefing?: () => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleQueue?: (article: NewsArticle) => void;
  onToggleRead?: (article: NewsArticle) => void;
  onMuteSource?: (sourceId: string, sourceName: string) => void;
  onDismissLessLikeThis?: (article: NewsArticle) => void;
  onShowMore: () => void;
  onOpenDiscover?: () => void;
}

export function HomeFeedList({
  batchKey,
  compactPane = false,
  isToday,
  isLatest,
  activeTopic,
  unreadOnly,
  visibleArticles,
  filteredStoriesCount,
  visibleLimit,
  lead,
  hasFocusColumn,
  focusStories,
  streamStories,
  featured,
  days,
  allArticles,
  stories,
  profile,
  focusedStoryId,
  bookmarkedSet,
  likedSet,
  queueSet,
  readSet,
  offlineLinks,
  readingProgress,
  canSwipeDismiss,
  isStoryRead,
  explainStory,
  onOpenArticle,
  onOpenStory,
  onPlayBriefing,
  onToggleBookmark,
  onToggleLike,
  onToggleQueue,
  onToggleRead,
  onMuteSource,
  onDismissLessLikeThis,
  onShowMore,
  onOpenDiscover,
}: HomeFeedListProps) {
  const { t, categoryLabel, formatRelative } = useI18n();
  const [editionOpen, setEditionOpen] = useState(false);
  const [sinceState, setSinceState] = useState<{
    summary: import('../../lib/stories/sinceYouLeft').SinceYouLeftResult;
    dismiss: () => void;
  } | null>(null);

  useEffect(() => {
    if (!isToday || stories.length === 0) return;
    let active = true;
    void import('../../lib/stories/sinceYouLeft').then(mod => {
      if (!active) return;
      const nowMs = Date.now();
      const lastVisit = mod.readLastVisitAt();
      const seenMap = mod.readStorySeenMap();
      const result = mod.computeSinceYouLeft(stories, lastVisit, seenMap, nowMs);
      if (result) {
        setSinceState({
          summary: result,
          dismiss: () => {
            mod.writeStorySeenMap(mod.markStoriesSeen(seenMap, stories, Date.now()));
            mod.writeLastVisitAt(Date.now());
            setSinceState(null);
          },
        });
      } else {
        mod.writeLastVisitAt(nowMs);
      }
    });
    return () => {
      active = false;
    };
  }, [isToday, stories]);

  const cardProps = (story: HomeStory, opts?: { suppressClusterReason?: boolean }) => {
    const article = story.lead;
    const rawReason = explainStory(story);
    const rankingReason = opts?.suppressClusterReason && story.reports.length > 1 && rawReason && /quellen berichten|sources reporting|sources|fuentes|fonti/i.test(rawReason)
      ? undefined
      : rawReason;
    return {
      article,
      isBookmarked: bookmarkedSet.has(article.id),
      isLiked: likedSet.has(article.id),
      inQueue: queueSet.has(article.id),
      isRead: isStoryRead(story),
      isOfflineReady: offlineLinks?.has(article.link),
      publisherCount: countDistinctPublishers(story.reports),
      rankingReason,
      readingProgress: readingProgress[article.id]?.ratio,
      onOpen: onOpenArticle,
      onToggleBookmark,
      onToggleLike,
      onToggleQueue,
      onToggleRead,
      onMuteSource,
      onDismissLessLikeThis: canSwipeDismiss ? onDismissLessLikeThis : undefined,
    };
  };

  const storyDetails = (story: HomeStory) => (
    <StoryClusterDisclosure story={story} onOpenReport={onOpenArticle} onOpenStory={onOpenStory} />
  );

  const renderStories = (items: HomeStory[]) => items.map(story => {
    const calmStory = story as CalmHomeStory;
    const isFocused = focusedStoryId === story.lead.id;
    if (calmStory.plainTextOnly) {
      const distinctCount = uniqueSourcesOf(story.reports).length;
      return (
        <div
          key={story.lead.id}
          data-story-id={story.lead.id}
          data-testid="calm-plain-line"
          className={`min-w-0 rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3.5 py-2.5 ${calmStory.calmDampened ? 'opacity-75' : ''} ${isFocused ? 'ring-2 ring-[var(--accent)]' : ''}`}
        >
          <button
            type="button"
            onClick={() => onOpenArticle(story.lead)}
            className="flex w-full items-baseline justify-between gap-3 text-left"
          >
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--ink)]">{story.lead.title}</span>
            <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted)]">
              {distinctCount > 1 ? `${distinctCount}× · ` : ''}{story.lead.sourceName}
            </span>
          </button>
        </div>
      );
    }
    const large = featured.has(story.lead.id) && !calmStory.calmDampened;
    const Card = large ? HeadlineArticleCard : CompactArticleCard;
    return (
      <div
        key={story.lead.id}
        data-story-id={story.lead.id}
        className={`${large ? 'min-w-0 md:col-span-2' : 'min-w-0'} ${calmStory.calmDampened ? 'opacity-80' : ''} ${isFocused ? 'rounded-[var(--card-radius)] ring-2 ring-[var(--accent)]' : ''}`}
      >
        <SwipeableArticleCard article={story.lead} enabled={canSwipeDismiss} onDismiss={onDismissLessLikeThis}>
          <Card {...cardProps(story)} />
        </SwipeableArticleCard>
        {storyDetails(story)}
      </div>
    );
  });

  return (
    <div className="feed-content space-y-3 sm:space-y-6" key={batchKey}>
      {isToday ? (
        <>
          {sinceState && activeTopic === 'all' && !unreadOnly && visibleArticles.length >= 3 && (
            <Suspense fallback={null}>
              <SinceYouLeftBanner
                summary={sinceState.summary}
                onOpenArticle={onOpenArticle}
                onDismiss={sinceState.dismiss}
              />
            </Suspense>
          )}
          {lead && (
            <div className={hasFocusColumn ? 'grid gap-3 sm:gap-5 lg:grid-cols-12 lg:items-start' : undefined}>
              <div
                data-story-id={lead.lead.id}
                className={hasFocusColumn ? 'min-w-0 lg:col-span-7 xl:col-span-7' : 'min-w-0'}
              >
                {(lead as CalmHomeStory).plainTextOnly ? (
                  <div
                    data-story-id={lead.lead.id}
                    data-testid="calm-plain-line"
                    className="rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--panel)] px-4 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenArticle(lead.lead)}
                      className="flex w-full items-baseline justify-between gap-3 text-left"
                    >
                      <span className="min-w-0 flex-1 text-base font-semibold text-[var(--ink)]">{lead.lead.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-[var(--muted)]">{lead.lead.sourceName}</span>
                    </button>
                  </div>
                ) : (
                  <SwipeableArticleCard article={lead.lead} enabled={canSwipeDismiss} onDismiss={onDismissLessLikeThis}>
                    <HeadlineArticleCard {...cardProps(lead, { suppressClusterReason: true })} lead leadIndex={hasFocusColumn ? '01' : undefined} />
                  </SwipeableArticleCard>
                )}
                {storyDetails(lead)}
              </div>

              {hasFocusColumn && (
                <section
                  aria-labelledby="today-headlines"
                  className="settings-group article-card min-w-0 overflow-hidden lg:col-span-5 xl:col-span-5"
                >
                  <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2.5">
                    <h2
                      id="today-headlines"
                      className="text-[11px] font-bold uppercase tracking-[0.09em] text-[var(--muted)]"
                    >
                      {t('homeHeadlines')}
                    </h2>
                    <span className="text-[11px] font-semibold tabular-nums text-[var(--muted)]">
                      02 – 0{focusStories.length + 1}
                    </span>
                  </div>
                  <ol className="stagger-grid divide-y divide-[var(--line)]">
                    {focusStories.map((story, idx) => {
                      const article = story.lead;
                      const distinctSources = uniqueSourcesOf(story.reports);
                      const isRowRead = readSet.has(article.id);
                      const paywalled = isLikelyPaywalledArticle(article);
                      const rowRatio = readingProgress[article.id]?.ratio;
                      const rowPct = rowRatio && rowRatio >= 0.12 && rowRatio < 0.92 ? Math.round(rowRatio * 100) : 0;
                      const categoryColor = article.isBreaking
                        ? 'text-rose-700 dark:text-rose-400'
                        : (CATEGORY_TEXT_STYLES[article.category] || 'text-[var(--accent)]');
                      const reason = explainStory(story);
                      return (
                        <li
                          key={article.id}
                          data-story-id={article.id}
                          className={focusedStoryId === article.id ? 'ring-2 ring-inset ring-[var(--accent)]' : undefined}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenArticle(article)}
                            className="group flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--control)]/55 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                          >
                            <span className="w-5 shrink-0 pt-0.5 text-xs font-bold tabular-nums text-[var(--muted)]">
                              0{idx + 2}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className={`text-[11px] font-bold tracking-wide ${categoryColor}`}>
                                  {article.isBreaking
                                    ? `${t('breaking')} · ${categoryLabel(article.category)}`
                                    : categoryLabel(article.category)}
                                </span>
                                {paywalled && (
                                  <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--muted)]">
                                    <Lock size={9} aria-hidden="true" />
                                    {t('paywallSourceOnlyBadge')}
                                  </span>
                                )}
                                {distinctSources.length > 1 && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums text-[var(--muted)]">
                                    <span className="flex -space-x-1" aria-hidden="true">
                                      {distinctSources.slice(0, 3).map(src => (
                                        <span key={src.sourceId} className="inline-flex rounded-[4px] ring-1 ring-[var(--panel)]">
                                          <SourceIcon
                                            source={{ id: src.sourceId, shortCode: src.sourceShortCode, accentColor: src.sourceColor }}
                                            size="h-3.5 w-3.5 rounded-[3px] text-[6px]"
                                          />
                                        </span>
                                      ))}
                                    </span>
                                    <span>+{distinctSources.length - 1}</span>
                                  </span>
                                )}
                              </div>
                              <h3 className={`mt-1 line-clamp-2 [overflow-wrap:break-word] text-[14.5px] font-bold leading-[1.32] tracking-[-0.015em] [text-wrap:balance] transition-opacity [@media(hover:hover)]:group-hover:opacity-80 ${
                                isRowRead && !rowPct ? 'text-[var(--ink)]/70' : 'text-[var(--ink)]'
                              }`}>
                                {article.title}
                              </h3>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[var(--muted)] tabular-nums">
                                <SourceIcon
                                  source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
                                  size="h-3.5 w-3.5 rounded-[3px] text-[6px]"
                                />
                                <span className="font-medium text-[var(--ink)]/85">{article.sourceName}</span>
                                <span aria-hidden="true">·</span>
                                <span className="whitespace-nowrap">{formatRelative(article.publishedAt)}</span>
                                {rowPct > 0 ? (
                                  <span className="whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent)]">
                                    {t('readingProgressLabel', { percent: rowPct })}
                                  </span>
                                ) : isRowRead ? (
                                  <span className="hidden sm:inline-flex whitespace-nowrap rounded-full bg-[var(--control)] px-2 py-0.5 text-[10.5px]">
                                    {t('readLabel')}
                                  </span>
                                ) : article.readingTimeMin > 0 ? (
                                  <span className="hidden sm:inline whitespace-nowrap">
                                    <span aria-hidden="true">· </span>
                                    {t('briefingReadMin', { min: article.readingTimeMin })}
                                  </span>
                                ) : null}
                                {offlineLinks?.has(article.link) && (
                                  <span
                                    data-testid="offline-ready-badge"
                                    className="whitespace-nowrap rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400"
                                  >
                                    {t('offlineReadyBadge')}
                                  </span>
                                )}
                              </div>
                              {reason && (
                                <p
                                  data-testid="feed-reason"
                                  className="mt-1 truncate text-[11px] font-medium text-[var(--muted)]/85"
                                >
                                  {reason}
                                </p>
                              )}
                            </div>
                            {article.imageUrl && !(story as CalmHomeStory).plainTextOnly && (
                              <div className="article-thumbnail h-[66px] w-[84px] shrink-0 overflow-hidden rounded-[10px] bg-[var(--control)]">
                                <ArticleImage
                                  src={article.imageUrl}
                                  alt=""
                                  sourceShortCode={article.sourceShortCode}
                                  sourceColor={article.sourceColor}
                                  className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                                />
                              </div>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}
            </div>
          )}

          {activeTopic === 'all' && !unreadOnly && visibleArticles.length >= 3 && (
            <div className="space-y-3">
              <Suspense fallback={null}>
                <DailyBriefingCard
                  articles={allArticles.length > 0 ? allArticles : stories.map(s => s.lead)}
                  onOpenArticle={onOpenArticle}
                  onPlayBriefing={onPlayBriefing}
                  editionToggle={profile ? (
                    <button
                      type="button"
                      data-testid="toggle-daily-edition-button"
                      aria-expanded={editionOpen}
                      onClick={() => setEditionOpen(prev => !prev)}
                      className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold"
                    >
                      <Clock size={13} aria-hidden="true" />
                      <span>{t('dailyEditionToggle')}</span>
                    </button>
                  ) : undefined}
                />
              </Suspense>
              {profile && editionOpen && (
                <div className="bounce-in">
                  <Suspense fallback={null}>
                    <DailyEditionPanel stories={stories} profile={profile} onOpenArticle={onOpenArticle} />
                  </Suspense>
                </div>
              )}
            </div>
          )}

          {streamStories.length > 0 && (
            <section aria-labelledby="today-more">
              <h2 id="today-more" className="mb-3 text-xl font-bold tracking-tight">
                {hasFocusColumn ? t('homeMore') : t('homeHeadlines')}
              </h2>
              <div className={compactPane ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'}>
                {renderStories(streamStories)}
              </div>
            </section>
          )}
        </>
      ) : isLatest ? (
        [...days].map(([day, items]) => (
          <section key={day} aria-label={day}>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-[var(--muted)]">{day}</h2>
            <div className={compactPane ? 'grid grid-cols-1 gap-3' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'}>{renderStories(items)}</div>
          </section>
        ))
      ) : (
        <div className={compactPane ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3'}>
          {renderStories(visibleArticles)}
        </div>
      )}
      {filteredStoriesCount > visibleLimit ? (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            className="choice-pill px-6"
            onClick={onShowMore}
          >
            {t('homeShowMore')}
          </button>
        </div>
      ) : isToday && visibleArticles.length > 0 ? (
        <div className="flex flex-col items-center gap-2 border-t border-[var(--line)] pt-7 pb-3 text-center">
          <CheckCircle2 size={22} className="text-[var(--accent)]" aria-hidden="true" />
          <p className="text-sm font-bold text-[var(--ink)]">{t('feedCaughtUpTitle')}</p>
          <p className="text-xs text-[var(--muted)]">{t('feedCaughtUpHint')}</p>
          {onOpenDiscover && (
            <button type="button" className="choice-pill mt-1 text-xs" onClick={onOpenDiscover}>
              {t('navDiscover')}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

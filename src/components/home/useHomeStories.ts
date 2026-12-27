import { useCallback, useEffect, useMemo, useState } from 'react';
import type { NewsArticle, NewsCategory, NewsSource, PersonalizationProfile } from '../../types/news';
import { filterFreeStories, matchesUserRegionFilter, type HomeStory } from '../../lib/feeds/newsFeed';
import { getRegionName, type UserRegion } from '../../lib/i18n/regionFormat';
import { TOPICS, type HomeTab } from '../../lib/storage/preferences';
import { featuredStoryIds } from '../../lib/search/featuredStories';
import { computeNextFocusedIndex, shouldHandleGlobalShortcut } from '../../lib/ui/keyboardShortcuts';
import { filterUnreadStories } from '../../lib/reader/readerExtras';
import { useI18n } from '../../lib/i18n/i18n';
import { applyCalmMode, type CalmModeConfig } from '../../lib/search/calmMode';
import { explainFeedStory } from '../../lib/feeds/feedExplain';
import { evaluateSmartFeed, type SmartFeed } from '../../lib/search/smartFeeds';
import { isLikelyPaywalledArticle } from '../../lib/api/publisherPolicy';
import type { HomeTopicFilter } from './HomeTopicRail';
import { usePullRefresh } from './usePullRefresh';

const LANG_DEFAULT_REGION: Record<string, UserRegion> = {
  de: 'DE',
  en: 'UK',
  fr: 'FR',
  es: 'ES',
  it: 'IT',
  pt: 'PT',
};

export interface UseHomeStoriesParams {
  stories: HomeStory[];
  hasActiveSources: boolean;
  showHero: boolean;
  selectedCategory: HomeTab;
  profile: PersonalizationProfile;
  readingQueueIds: string[];
  isLoading: boolean;
  onRefresh: (force?: boolean) => Promise<void>;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onToggleBookmark?: (article: NewsArticle) => void;
  onDismissLessLikeThis?: (article: NewsArticle) => void;
  shortcutsSuspended: boolean;
  selectedTopics: readonly NewsCategory[];
  allArticles: NewsArticle[];
  sources: NewsSource[];
  smartFeeds: SmartFeed[];
  activeSmartFeedId: string | null;
  offlineLinks?: ReadonlySet<string>;
  mutedSourceIds?: ReadonlySet<string>;
  userRegion?: UserRegion;
  hidePaywalled: boolean;
  calmMode?: CalmModeConfig;
}

export function useHomeStories({
  stories,
  hasActiveSources,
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
}: UseHomeStoriesParams) {
  const { lang, t, categoryLabel, formatTimelineDate } = useI18n();
  const pull = usePullRefresh({ hasActiveSources, isLoading, onRefresh });
  const { feedBody } = pull;
  const [topicFilter, setTopicFilter] = useState<HomeTopicFilter>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [topicsExpanded, setTopicsExpanded] = useState(false);
  const [focusedStoryId, setFocusedStoryId] = useState<string | null>(null);
  const [previewStoryId, setPreviewStoryId] = useState<string | null>(null);

  const activeSmartFeed = useMemo(
    () => (activeSmartFeedId ? smartFeeds.find(feed => feed.id === activeSmartFeedId) ?? null : null),
    [activeSmartFeedId, smartFeeds],
  );

  const isToday = !activeSmartFeed && selectedCategory === 'today';
  const isForYou = !activeSmartFeed && selectedCategory === 'for-you';
  const isLatest = !activeSmartFeed && selectedCategory === 'latest';

  const hasLearnedWeights = useMemo(
    () =>
      Object.values(profile.topicWeights).some(weight => Math.abs(weight) >= 0.01)
      || Object.values(profile.sourceWeights).some(weight => Math.abs(weight) >= 0.01),
    [profile.topicWeights, profile.sourceWeights],
  );
  const showForYouOnboarding = isForYou && selectedTopics.length === 0 && !hasLearnedWeights;

  const readSet = useMemo(() => new Set(profile.readIds), [profile.readIds]);
  const queueSet = useMemo(() => new Set(readingQueueIds), [readingQueueIds]);
  const bookmarkedSet = useMemo(() => new Set(profile.bookmarkedIds), [profile.bookmarkedIds]);
  const likedSet = useMemo(() => new Set(profile.likedIds), [profile.likedIds]);

  const smartFeedStories = useMemo<HomeStory[]>(() => {
    if (!activeSmartFeed) return [];
    const pool = allArticles.length > 0 ? allArticles : stories.map(story => story.lead);
    return evaluateSmartFeed(activeSmartFeed, pool, {
      readIds: readSet,
      offlineLinks,
      mutedSourceIds,
    }).map(article => ({ lead: article, reports: [article] }));
  }, [activeSmartFeed, allArticles, stories, readSet, offlineLinks, mutedSourceIds]);

  const activeStories = activeSmartFeed ? smartFeedStories : stories;

  const availableTopics = useMemo(() => {
    if (!isToday) return [];
    const present = new Set(activeStories.map(story => story.lead.category));
    return TOPICS
      .filter(topic => present.has(topic))
      .sort((a, b) => (profile.topicWeights[b] ?? 0) - (profile.topicWeights[a] ?? 0));
  }, [isToday, activeStories, profile.topicWeights]);

  const sourcesById = useMemo(
    () => new Map(sources.map(source => [source.id, source])),
    [sources],
  );

  const activeUserRegion: UserRegion = useMemo(() => {
    if (userRegion) return userRegion;
    return LANG_DEFAULT_REGION[lang] ?? 'DE';
  }, [userRegion, lang]);

  const activeTopic: HomeTopicFilter = isToday && topicFilter !== 'all' && (
    topicFilter === 'region' || availableTopics.includes(topicFilter)
  )
    ? topicFilter
    : 'all';

  const visibleTopics = useMemo(() => {
    if (topicsExpanded || availableTopics.length <= 5) return availableTopics;
    const top = availableTopics.slice(0, 5);
    if (activeTopic !== 'all' && activeTopic !== 'region' && !top.includes(activeTopic)) {
      return [...top.slice(0, 4), activeTopic];
    }
    return top;
  }, [availableTopics, topicsExpanded, activeTopic]);

  const hiddenTopicCount = Math.max(0, availableTopics.length - visibleTopics.length);

  const topicStories = useMemo(() => {
    if (!isToday || activeTopic === 'all') return activeStories;
    if (activeTopic === 'region') {
      return activeStories.filter(story =>
        story.reports.some(report =>
          matchesUserRegionFilter(report, activeUserRegion, sourcesById.get(report.sourceId)?.region),
        ),
      );
    }
    return activeStories.filter(story => story.lead.category === activeTopic);
  }, [isToday, activeTopic, activeStories, activeUserRegion, sourcesById]);

  const filterChipLabel = useCallback((filter: HomeTopicFilter) => {
    if (filter === 'all') return t('all');
    if (filter === 'region') return getRegionName(activeUserRegion, lang);
    return categoryLabel(filter);
  }, [t, activeUserRegion, lang, categoryLabel]);

  const hasPaywalledInScope = useMemo(
    () => topicStories.some(story => isLikelyPaywalledArticle(story.lead)),
    [topicStories],
  );

  const paywallFilteredStories = useMemo(
    () => (hidePaywalled ? filterFreeStories(topicStories) : topicStories),
    [hidePaywalled, topicStories],
  );

  const isStoryRead = useCallback(
    (story: HomeStory) => story.reports.some(report => readSet.has(report.id)),
    [readSet],
  );

  const readCountInScope = useMemo(
    () => paywallFilteredStories.reduce((count, story) => count + (isStoryRead(story) ? 1 : 0), 0),
    [paywallFilteredStories, isStoryRead],
  );
  const unreadCountInScope = paywallFilteredStories.length - readCountInScope;

  const unreadFilteredStories = useMemo(
    () => filterUnreadStories(paywallFilteredStories, readSet, unreadOnly),
    [paywallFilteredStories, readSet, unreadOnly],
  );
  const filteredStories = useMemo(
    () => applyCalmMode(unreadFilteredStories, calmMode),
    [unreadFilteredStories, calmMode],
  );

  const batchKey = `${activeSmartFeed ? `smart:${activeSmartFeed.id}` : selectedCategory}:${activeTopic}:${unreadOnly ? 'unread' : 'all'}:${hidePaywalled ? 'free' : 'any'}`;
  const [batch, setBatch] = useState({ key: batchKey, limit: 14 });
  const visibleLimit = batch.key === batchKey ? batch.limit : 14;
  const visibleArticles = filteredStories.slice(0, visibleLimit);
  const readerContextList = useMemo(
    () => filteredStories.slice(0, Math.max(visibleLimit, 36)).map(story => story.lead),
    [filteredStories, visibleLimit],
  );

  const openFromFeed = useCallback(
    (article: NewsArticle) => onOpenArticle(article, readerContextList),
    [onOpenArticle, readerContextList],
  );

  useEffect(() => {
    if (shortcutsSuspended || !hasActiveSources || visibleArticles.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!shouldHandleGlobalShortcut(event)) return;
      if (event.key === 'j' || event.key === 'k' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const anchorId = focusedStoryId ?? previewStoryId;
        const currentIndex = anchorId
          ? visibleArticles.findIndex(story => story.lead.id === anchorId)
          : -1;
        const direction = event.key === 'j' || event.key === 'ArrowDown' ? 'next' : 'prev';
        const nextIndex = computeNextFocusedIndex(currentIndex, visibleArticles.length, direction);
        const target = visibleArticles[nextIndex];
        if (!target) return;
        setFocusedStoryId(target.lead.id);
        if (previewStoryId !== null) setPreviewStoryId(target.lead.id);
        const container = feedBody.current?.querySelector<HTMLElement>(
          `[data-story-id="${CSS.escape(target.lead.id)}"]`,
        );
        container?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        container?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
      } else if (event.key === 'p') {
        event.preventDefault();
        const targetId = focusedStoryId ?? visibleArticles[0]?.lead.id ?? null;
        if (targetId && previewStoryId !== targetId) setFocusedStoryId(targetId);
        setPreviewStoryId(prev => (prev === targetId ? null : targetId));
      } else if (event.key === 'Escape' && previewStoryId !== null) {
        event.preventDefault();
        const returnId = previewStoryId;
        setPreviewStoryId(null);
        const container = feedBody.current?.querySelector<HTMLElement>(
          `[data-story-id="${CSS.escape(returnId)}"]`,
        );
        container?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
      } else if (event.key === 's' && focusedStoryId && onToggleBookmark) {
        const target = visibleArticles.find(story => story.lead.id === focusedStoryId);
        if (target) {
          event.preventDefault();
          onToggleBookmark(target.lead);
        }
      } else if ((event.key === 'Enter' || event.key === 'o') && focusedStoryId && !(event.target instanceof HTMLButtonElement && event.key === 'Enter')) {
        const target = visibleArticles.find(story => story.lead.id === focusedStoryId);
        if (target) {
          event.preventDefault();
          openFromFeed(target.lead);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutsSuspended, hasActiveSources, visibleArticles, focusedStoryId, previewStoryId, openFromFeed, onToggleBookmark]);

  const previewArticle = useMemo(
    () => (previewStoryId ? visibleArticles.find(s => s.lead.id === previewStoryId)?.lead ?? null : null),
    [previewStoryId, visibleArticles],
  );

  const lead = isToday && showHero ? visibleArticles[0] : undefined;
  const headlines = visibleArticles.slice(lead ? 1 : 0);
  const hasFocusColumn = Boolean(isToday && lead && headlines.length >= 3);
  const focusCount = headlines.length >= 5 ? 5 : 4;
  const focusStories = hasFocusColumn ? headlines.slice(0, focusCount) : [];
  const streamStories = hasFocusColumn ? headlines.slice(focusCount) : headlines;

  const featured = useMemo(() => {
    if (!showHero || isLatest) return new Set<string>();
    if (isToday) {
      return featuredStoryIds(hasFocusColumn ? streamStories.slice(2) : streamStories, { featureLead: false });
    }
    return featuredStoryIds(visibleArticles, { featureLead: selectedCategory === 'for-you' });
  }, [showHero, isLatest, isToday, hasFocusColumn, streamStories, visibleArticles, selectedCategory]);

  const viewDescription = isToday
    ? t('homeDescToday')
    : selectedCategory === 'for-you'
      ? t('homeDescForYou')
      : t('homeDescLatest');

  const canSwipeDismiss = Boolean(onDismissLessLikeThis) && (isToday || selectedCategory === 'for-you');

  const explainStory = useCallback(
    (story: HomeStory) =>
      explainFeedStory(story, {
        tab: activeSmartFeed ? 'smart' : selectedCategory,
        smartFeedName: activeSmartFeed?.name,
        profile,
        selectedTopics,
        lang,
        categoryLabel,
      }),
    [activeSmartFeed, selectedCategory, profile, selectedTopics, lang, categoryLabel],
  );

  const days = useMemo(() => {
    const map = new Map<string, HomeStory[]>();
    if (!isLatest) return map;
    for (const story of visibleArticles) {
      const day = formatTimelineDate(new Date(story.lead.publishedAt));
      const storiesOnDay = map.get(day);
      if (storiesOnDay) storiesOnDay.push(story);
      else map.set(day, [story]);
    }
    return map;
  }, [isLatest, visibleArticles, formatTimelineDate]);

  return {
    ...pull,
    topicFilter,
    setTopicFilter,
    unreadOnly,
    setUnreadOnly,
    topicsExpanded,
    setTopicsExpanded,
    focusedStoryId,
    previewArticle,
    togglePreviewPane: () => setPreviewStoryId(prev => (prev ? null : (focusedStoryId ?? visibleArticles[0]?.lead.id ?? null))),
    closePreviewPane: () => setPreviewStoryId(null),
    activeSmartFeed,
    isToday,
    isForYou,
    isLatest,
    showForYouOnboarding,
    readSet,
    queueSet,
    bookmarkedSet,
    likedSet,
    availableTopics,
    activeUserRegion,
    activeTopic,
    visibleTopics,
    hiddenTopicCount,
    topicStories,
    filterChipLabel,
    hasPaywalledInScope,
    paywallFilteredStories,
    isStoryRead,
    readCountInScope,
    unreadCountInScope,
    filteredStories,
    batchKey,
    visibleLimit,
    showMore: () => setBatch({ key: batchKey, limit: visibleLimit + 24 }),
    visibleArticles,
    openFromFeed,
    lead,
    hasFocusColumn,
    focusStories,
    streamStories,
    featured,
    viewDescription,
    canSwipeDismiss,
    explainStory,
    days,
  };
}

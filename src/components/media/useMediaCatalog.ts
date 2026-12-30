import { useEffect, useMemo, useState } from 'react';
import {
  filterRadioStations,
  RADIO_STATIONS,
  type RadioFilterGroup,
} from '../../lib/audio/radioCatalog';
import { STARTER_PACKS } from '../../lib/feeds/catalog';
import {
  partitionByRegionAndLanguage,
  type ContentFormat,
  type UserRegion,
} from '../../lib/i18n/regionFormat';
import { collectDistinctMedia } from '../../lib/reader/articleMedia';
import type { AudioPositionEntry } from '../../lib/reader/readerExtras';
import {
  buildClipsPlaylist,
  extractContinueListening,
  extractMediaChannels,
  filterMediaEntries,
  rankMediaEntries,
  selectMediaDiscoverySources,
  selectMediaStarterPacks,
  type MediaEntry,
  type MediaTabFilter,
} from '../../lib/search/clipsEngine';
import type { AppLanguage, NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';

export function useMediaCatalog({
  articles,
  sources,
  profile,
  userRegion,
  contentLanguages,
  preferredFormats,
  lang,
  filter,
  radioGroup,
  mediaQuery,
  selectedChannel,
  setSelectedChannel,
  showAllChannels,
  audioPositions,
  radioFavorites,
  radioPlayCounts,
}: {
  articles: NewsArticle[];
  sources: NewsSource[];
  profile?: PersonalizationProfile;
  userRegion?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
  preferredFormats?: readonly ContentFormat[];
  lang: AppLanguage;
  filter: MediaTabFilter;
  radioGroup: RadioFilterGroup;
  mediaQuery: string;
  selectedChannel: string | null;
  setSelectedChannel: (id: string | null) => void;
  showAllChannels: boolean;
  audioPositions: Record<string, AudioPositionEntry>;
  radioFavorites: string[];
  radioPlayCounts?: Record<string, number>;
}) {
  const [videoLimit, setVideoLimit] = useState(12);
  const [audioLimit, setAudioLimit] = useState(12);

  useEffect(() => {
    setVideoLimit(12);
    setAudioLimit(12);
  }, [selectedChannel, mediaQuery]);

  const sourcesById = useMemo(() => new Map(sources.map(source => [source.id, source])), [sources]);
  const effectiveLangs = useMemo(
    () => (contentLanguages && contentLanguages.length > 0 ? contentLanguages : [lang]),
    [contentLanguages, lang],
  );
  const mediaRanking = useMemo(
    () => ({ profile, sources, region: userRegion, contentLanguages: effectiveLangs }),
    [profile, sources, userRegion, effectiveLangs],
  );

  const allEntries = useMemo(() => collectDistinctMedia(articles), [articles]);
  const searchedEntries = useMemo(
    () => rankMediaEntries(filterMediaEntries(allEntries, mediaQuery), mediaRanking),
    [allEntries, mediaQuery, mediaRanking],
  );
  const channels = useMemo(() => extractMediaChannels(searchedEntries, filter), [searchedEntries, filter]);

  const visibleChannels = useMemo(() => {
    if (showAllChannels || channels.length <= 6) return channels;
    const base = channels.slice(0, 6);
    if (selectedChannel && !base.some(c => c.sourceId === selectedChannel)) {
      const chosen = channels.find(c => c.sourceId === selectedChannel);
      if (chosen) return [...base.slice(0, 5), chosen];
    }
    return base;
  }, [channels, showAllChannels, selectedChannel]);

  useEffect(() => {
    if (selectedChannel && !channels.some(channel => channel.sourceId === selectedChannel)) {
      setSelectedChannel(null);
    }
  }, [channels, selectedChannel, setSelectedChannel]);

  const filteredEntries = useMemo(
    () => (selectedChannel
      ? searchedEntries.filter(({ article }) => (article.sourceId || article.sourceName) === selectedChannel)
      : searchedEntries),
    [searchedEntries, selectedChannel],
  );

  const hasSearchQuery = mediaQuery.trim().length > 0;
  const { primaryEntries, otherCountryEntries } = useMemo(() => {
    if (hasSearchQuery || selectedChannel || (!userRegion && (!contentLanguages || contentLanguages.length === 0))) {
      return { primaryEntries: filteredEntries, otherCountryEntries: [] as MediaEntry[] };
    }
    const { primary, otherCountries } = partitionByRegionAndLanguage(
      filteredEntries,
      ({ article }) => {
        const src = sourcesById.get(article.sourceId);
        return { region: src?.region, language: src?.language };
      },
      { region: userRegion, contentLanguages: effectiveLangs },
    );
    return primary.length === 0
      ? { primaryEntries: filteredEntries, otherCountryEntries: [] as MediaEntry[] }
      : { primaryEntries: primary, otherCountryEntries: otherCountries };
  }, [filteredEntries, hasSearchQuery, selectedChannel, userRegion, contentLanguages, effectiveLangs, sourcesById]);

  const allClipsCount = useMemo(
    () => buildClipsPlaylist(searchedEntries, 'shorts', false, mediaRanking).items.length,
    [searchedEntries, mediaRanking],
  );
  const allVideoCount = useMemo(
    () => searchedEntries.filter(({ media }) => media.type !== 'audio' && !media.portrait).length,
    [searchedEntries],
  );
  const allAudioCount = useMemo(
    () => searchedEntries.filter(({ media }) => media.type === 'audio').length,
    [searchedEntries],
  );

  const clipsPreview = useMemo(
    () => buildClipsPlaylist(primaryEntries, 'shorts', false, mediaRanking).items,
    [primaryEntries, mediaRanking],
  );
  const clipsPlaylist = useMemo(
    () => buildClipsPlaylist(filteredEntries, 'shorts', true, mediaRanking).items,
    [filteredEntries, mediaRanking],
  );
  const videoItems = useMemo(
    () => primaryEntries.filter(({ media }) => media.type !== 'audio' && !media.portrait),
    [primaryEntries],
  );
  const sortNewestFirst = (a: MediaEntry, b: MediaEntry) =>
    (Date.parse(b.article.publishedAt) || 0) - (Date.parse(a.article.publishedAt) || 0);
  const audioItems = useMemo(
    () => primaryEntries.filter(({ media }) => media.type === 'audio').sort(sortNewestFirst),
    [primaryEntries],
  );
  const otherCountryVideoItems = useMemo(
    () => otherCountryEntries.filter(({ media }) => media.type !== 'audio' && !media.portrait),
    [otherCountryEntries],
  );
  const otherCountryAudioItems = useMemo(
    () => otherCountryEntries.filter(({ media }) => media.type === 'audio').sort(sortNewestFirst),
    [otherCountryEntries],
  );
  const continueListening = useMemo(
    () => extractContinueListening(filteredEntries, audioPositions, 6),
    [filteredEntries, audioPositions],
  );
  const subscribedIds = useMemo(
    () => new Set(sources.filter(source => source.subscribed).map(source => source.id)),
    [sources],
  );
  const contextualPacks = useMemo(() => {
    const packs = selectMediaStarterPacks(STARTER_PACKS, lang, filter);
    return packs.filter(pack => pack.sourceIds.some(id => !subscribedIds.has(id)));
  }, [lang, filter, subscribedIds]);
  const discoverChannels = useMemo(
    () => selectMediaDiscoverySources(sources, lang, filter, 6, {
      region: userRegion,
      contentLanguages: effectiveLangs,
      regionWeights: profile?.regionWeights,
    }),
    [sources, lang, filter, userRegion, effectiveLangs, profile?.regionWeights],
  );
  const visibleRadioStations = useMemo(
    () => filterRadioStations(RADIO_STATIONS, {
      query: mediaQuery,
      group: radioGroup,
      language: lang,
      region: userRegion,
      contentLanguages: effectiveLangs,
      regionWeights: profile?.regionWeights,
      favoriteIds: radioFavorites,
      playCounts: radioPlayCounts,
    }),
    [mediaQuery, radioGroup, lang, userRegion, effectiveLangs, profile?.regionWeights, radioFavorites, radioPlayCounts],
  );

  const filterCounts: Record<MediaTabFilter, number> = {
    all: searchedEntries.length,
    video: allVideoCount,
    audio: allAudioCount,
    radio: RADIO_STATIONS.length,
    clips: allClipsCount,
  };

  const hasAnyMedia = allEntries.length > 0;
  const prefersVideo = !preferredFormats
    || preferredFormats.includes('video')
    || (profile?.formatWeights?.video ?? 0) > 1.5
    || (profile?.formatWeights?.clips ?? 0) > 1.5;
  const prefersAudio = !preferredFormats
    || preferredFormats.includes('audio')
    || (profile?.formatWeights?.audio ?? 0) > 1.5;
  const suppressVideoInAll = filter === 'all' && !prefersVideo && audioItems.length > 0;
  const suppressAudioInAll = filter === 'all' && !prefersAudio && (videoItems.length > 0 || clipsPreview.length > 0);
  const showClipsDialog = filter === 'clips' && clipsPlaylist.length > 0;
  const showEmptyClipsInline = filter === 'clips' && clipsPlaylist.length === 0;
  const showRadioHub = filter === 'radio';
  const showShortsShelf = (filter === 'all' || filter === 'video') && !suppressVideoInAll && clipsPreview.length > 0;
  const showVideos = (filter === 'all' || filter === 'video') && !suppressVideoInAll && videoItems.length > 0;
  const showAudio = (filter === 'all' || filter === 'audio') && !suppressAudioInAll && audioItems.length > 0;
  const showContinueListening = (filter === 'all' || filter === 'audio') && !suppressAudioInAll && continueListening.length > 0;
  const showSearchEmpty = !showRadioHub && hasAnyMedia && hasSearchQuery && filteredEntries.length === 0;
  const showFormatEmpty = !showRadioHub && !showSearchEmpty && filter !== 'clips' && hasAnyMedia && !showShortsShelf && !showVideos && !showAudio;
  const visibleOtherCountryVideos = (filter === 'all' || filter === 'video') && !suppressVideoInAll ? otherCountryVideoItems : [];
  const visibleOtherCountryAudio = (filter === 'all' || filter === 'audio') && !suppressAudioInAll ? otherCountryAudioItems : [];

  return {
    videoLimit,
    setVideoLimit,
    audioLimit,
    setAudioLimit,
    effectiveLangs,
    channels,
    visibleChannels,
    filteredEntries,
    hasSearchQuery,
    clipsPreview,
    videoItems,
    audioItems,
    continueListening,
    contextualPacks,
    discoverChannels,
    visibleRadioStations,
    filterCounts,
    hasAnyMedia,
    showClipsDialog,
    showEmptyClipsInline,
    showRadioHub,
    showShortsShelf,
    showVideos,
    showAudio,
    showContinueListening,
    showSearchEmpty,
    showFormatEmpty,
    visibleOtherCountryVideos,
    visibleOtherCountryAudio,
    otherCountryMediaCount: visibleOtherCountryVideos.length + visibleOtherCountryAudio.length,
  };
}

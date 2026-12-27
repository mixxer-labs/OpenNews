import { useEffect, useMemo, useRef, useState } from 'react';
import { claimAudioChannel } from '../../lib/audio/audioCoordinator';
import type { ActiveAudioTrack } from '../../lib/audio/audioTypes';
import {
  buildRadioAudioTrack,
  type RadioFilterGroup,
  type RadioStation,
} from '../../lib/audio/radioCatalog';
import { useI18n } from '../../lib/i18n/i18n';
import { getMediaCopy } from '../../lib/i18n/mediaCopy';
import {
  getFormatLabel,
  type ContentFormat,
  type UserRegion,
} from '../../lib/i18n/regionFormat';
import { shareArticle } from '../../lib/platform/shareArticle';
import type { PlayableMedia } from '../../lib/reader/articleMedia';
import type { AudioPositionEntry } from '../../lib/reader/readerExtras';
import type { MediaEntry, MediaTabFilter } from '../../lib/search/clipsEngine';
import type { AppLanguage, NewsArticle, NewsSource, PersonalizationProfile } from '../../types/news';
import { ViewStatus } from '../shell/ViewStatus';
import { ClipsFeed } from './ClipsFeed';
import { MediaAudioCard } from './MediaAudioCard';
import { MediaChannelStrip } from './MediaChannelStrip';
import { MediaDiscoverySection } from './MediaDiscoverySection';
import { MediaFilterBar } from './MediaFilterBar';
import {
  MediaAudioSection,
  MediaContinueListeningShelf,
  MediaEmptyNotice,
  MediaOtherCountriesSection,
  MediaShortsShelf,
  MediaVideoSection,
} from './MediaShelves';
import { MediaVideoCard } from './MediaVideoCard';
import { RadioHub } from './RadioHub';
import { useMediaCatalog } from './useMediaCatalog';

export function MediaView({
  articles,
  sources = [],
  profile,
  userRegion,
  contentLanguages,
  preferredFormats,
  hasActiveSources,
  loading,
  background,
  activeAudioUrl,
  audioPositions = {},
  radioFavorites = [],
  radioPlayCounts,
  initialClipUrl,
  onClearInitialClip,
  onPlayAudio,
  onPlayRadio,
  onToggleRadioFavorite,
  onArticle,
  onSources,
  onToggleSubscribe,
  onApplyStarterPack,
  onLike,
  onSave,
  onEngaged,
  onSkipClip,
  liked,
  saved,
}: {
  articles: NewsArticle[];
  sources?: NewsSource[];
  profile?: PersonalizationProfile;
  userRegion?: UserRegion;
  contentLanguages?: readonly AppLanguage[];
  preferredFormats?: readonly ContentFormat[];
  hasActiveSources?: boolean;
  loading: boolean;
  background: boolean;
  activeAudioUrl?: string;
  audioPositions?: Record<string, AudioPositionEntry>;
  radioFavorites?: string[];
  radioPlayCounts?: Record<string, number>;
  initialClipUrl?: string;
  onClearInitialClip?: () => void;
  onPlayAudio?: (article: NewsArticle, media: PlayableMedia, queue?: ActiveAudioTrack[]) => void;
  onPlayRadio?: (track: ActiveAudioTrack) => void;
  onToggleRadioFavorite?: (stationId: string) => void;
  onArticle: (article: NewsArticle) => void;
  onSources: () => void;
  onToggleSubscribe?: (sourceId: string) => void;
  onApplyStarterPack?: (sourceIds: readonly string[]) => void;
  onLike: (article: NewsArticle) => void;
  onSave: (article: NewsArticle) => void;
  onEngaged: (article: NewsArticle, seconds: number) => void;
  onSkipClip?: (article: NewsArticle) => void;
  liked: string[];
  saved: string[];
}) {
  const { lang, t } = useI18n();
  const copy = getMediaCopy(lang);
  const radioOnlyPreferred = Boolean(
    preferredFormats
      && preferredFormats.includes('radio')
      && !preferredFormats.includes('video')
      && !preferredFormats.includes('audio'),
  );
  const [filter, setFilter] = useState<MediaTabFilter>(
    initialClipUrl
      ? 'clips'
      : radioOnlyPreferred && articles.length === 0
        ? 'radio'
        : 'all',
  );
  const [radioGroup, setRadioGroup] = useState<RadioFilterGroup>('all');
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [showAllChannels, setShowAllChannels] = useState(false);
  const [mediaQuery, setMediaQuery] = useState('');
  const [playingUrl, setPlayingUrl] = useState<string>();
  const [startClipUrl, setStartClipUrl] = useState<string | undefined>(initialClipUrl);
  const [shareFeedback, setShareFeedback] = useState('');
  const clipsButtonRef = useRef<HTMLButtonElement>(null);
  const shareTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shareTimerRef.current), []);

  const likedSet = useMemo(() => new Set(liked), [liked]);
  const savedSet = useMemo(() => new Set(saved), [saved]);
  const radioFavoritesSet = useMemo(() => new Set(radioFavorites), [radioFavorites]);

  useEffect(() => {
    if (initialClipUrl) {
      setStartClipUrl(initialClipUrl);
      setFilter('clips');
      onClearInitialClip?.();
    }
  }, [initialClipUrl, onClearInitialClip]);

  const catalog = useMediaCatalog({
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
  });

  const filterLabels: Record<MediaTabFilter, string> = {
    all: t('mediaFilterAll'),
    video: getFormatLabel('video', lang),
    audio: getFormatLabel('audio', lang),
    radio: getFormatLabel('radio', lang),
    clips: getFormatLabel('clips', lang),
  };

  const triggerRadioStation = (station: RadioStation) => {
    const track = buildRadioAudioTrack(station);
    if (onPlayRadio) onPlayRadio(track);
    else if (onPlayAudio) onPlayAudio(track.article, track.media);
  };

  const handleShare = (article: NewsArticle, mediaUrl: string) => {
    setShareFeedback('');
    void shareArticle(article, article.linkIsFeed ? mediaUrl : article.link)
      .then(copied => {
        if (copied) {
          setShareFeedback(t('linkCopied'));
          window.clearTimeout(shareTimerRef.current);
          shareTimerRef.current = window.setTimeout(() => setShareFeedback(''), 2400);
        }
      })
      .catch(error => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setShareFeedback(t('shareUnavailable'));
          window.clearTimeout(shareTimerRef.current);
          shareTimerRef.current = window.setTimeout(() => setShareFeedback(''), 2400);
        }
      });
  };

  const openClipTheater = (url?: string) => {
    claimAudioChannel('video-clips', () => setPlayingUrl(undefined));
    setPlayingUrl(undefined);
    setStartClipUrl(url);
    setFilter('clips');
  };

  const playAudioWithQueue = (article: NewsArticle, media: PlayableMedia) => {
    if (!onPlayAudio) {
      setPlayingUrl(playingUrl === media.url ? undefined : media.url);
      return;
    }
    const idx = catalog.audioItems.findIndex(item => item.media.url === media.url);
    const upcoming: ActiveAudioTrack[] = idx >= 0
      ? catalog.audioItems.slice(idx + 1, idx + 10).map(item => ({ article: item.article, media: item.media }))
      : catalog.audioItems.filter(item => item.media.url !== media.url).slice(0, 8).map(item => ({ article: item.article, media: item.media }));
    onPlayAudio(article, media, upcoming);
  };

  const activeVideoEntry = useMemo(
    () => catalog.videoItems.find(({ media }) => media.url === playingUrl),
    [catalog.videoItems, playingUrl],
  );

  const renderVideoCard = (entry: MediaEntry, featured = false) => (
    <MediaVideoCard key={entry.media.url} entry={entry} featured={featured} isPlaying={playingUrl === entry.media.url}
      isLiked={likedSet.has(entry.article.id)} isSaved={savedSet.has(entry.article.id)} background={background}
      copy={copy} onPlayUrl={setPlayingUrl} onStopUrl={() => setPlayingUrl(undefined)} onArticle={onArticle}
      onLike={onLike} onSave={onSave} onShare={handleShare} onEngaged={onEngaged} />
  );

  const renderAudioCard = (entry: MediaEntry) => (
    <MediaAudioCard key={entry.media.url} entry={entry} activeAudioUrl={activeAudioUrl} playingUrl={playingUrl}
      hasPersistentPlayer={Boolean(onPlayAudio)} savedPos={audioPositions[entry.media.url]}
      isLiked={likedSet.has(entry.article.id)} isSaved={savedSet.has(entry.article.id)} background={background}
      copy={copy} onPlayAudioWithQueue={playAudioWithQueue} onArticle={onArticle}
      onLike={onLike} onSave={onSave} onShare={handleShare} onEngaged={onEngaged} />
  );

  return (
    <section aria-labelledby="media-heading" className="screen-entry space-y-6">
      <p role="status" className={shareFeedback ? 'text-sm font-medium text-[var(--accent)]' : 'sr-only'}>
        {shareFeedback}
      </p>

      <MediaFilterBar
        filter={filter}
        filterLabels={filterLabels}
        filterCounts={catalog.filterCounts}
        hasAnyMedia={catalog.hasAnyMedia}
        showRadioHub={catalog.showRadioHub}
        mediaQuery={mediaQuery}
        copy={copy}
        clipsButtonRef={clipsButtonRef}
        onSelectFilter={key => {
          if (key === 'clips') openClipTheater(undefined);
          else { setFilter(key); setPlayingUrl(undefined); }
        }}
        onQueryChange={setMediaQuery}
        onSources={onSources}
      />

      {catalog.channels.length > 1 && filter !== 'clips' && filter !== 'radio' && (
        <MediaChannelStrip channels={catalog.channels} visibleChannels={catalog.visibleChannels}
          selectedChannel={selectedChannel} showAllChannels={showAllChannels} filter={filter}
          onSelectChannel={id => { setSelectedChannel(id); setPlayingUrl(undefined); }}
          onToggleShowAll={() => setShowAllChannels(prev => !prev)} />
      )}

      {catalog.showClipsDialog && (
        <ClipsFeed entries={catalog.filteredEntries} initialUrl={startClipUrl} loading={loading} liked={liked} saved={saved}
          profile={profile} sources={sources} userRegion={userRegion} contentLanguages={catalog.effectiveLangs}
          onClose={() => { setFilter('all'); setStartClipUrl(undefined); clipsButtonRef.current?.focus({ preventScroll: true }); }}
          onArticle={onArticle} onSources={onSources} onLike={onLike} onSave={onSave} onEngaged={onEngaged} onSkip={onSkipClip} />
      )}

      {catalog.showEmptyClipsInline && (
        <MediaEmptyNotice variant="clips" loading={loading} hasAnyMedia={catalog.hasAnyMedia} filter={filter} copy={copy}
          onSources={onSources} onApplyStarterPack={onApplyStarterPack} onResetFilter={() => setFilter('all')} />
      )}

      {!catalog.hasAnyMedia && filter !== 'clips' && filter !== 'radio' && (
        <MediaEmptyNotice variant="empty" loading={loading} hasActiveSources={hasActiveSources} hasAnyMedia={catalog.hasAnyMedia}
          filter={filter} copy={copy} onSources={onSources} onApplyStarterPack={onApplyStarterPack} onResetFilter={() => setFilter('all')} />
      )}

      {catalog.showRadioHub && (
        <RadioHub copy={copy} radioGroup={radioGroup} onSelectGroup={setRadioGroup} visibleStations={catalog.visibleRadioStations}
          radioFavorites={radioFavorites} radioFavoritesSet={radioFavoritesSet} hasSearchQuery={catalog.hasSearchQuery}
          activeAudioUrl={activeAudioUrl} userRegion={userRegion} contentLanguages={catalog.effectiveLangs}
          onClearSearch={() => setMediaQuery('')} onTriggerStation={triggerRadioStation} onToggleFavorite={onToggleRadioFavorite} />
      )}

      {catalog.showSearchEmpty && (
        <ViewStatus title={copy.searchNoResults} action={(
          <button type="button" className="choice-pill" onClick={() => { setMediaQuery(''); setSelectedChannel(null); }}>
            {copy.clearSearch}
          </button>
        )} />
      )}

      {catalog.showFormatEmpty && (
        <MediaEmptyNotice variant="format" loading={loading} hasAnyMedia={catalog.hasAnyMedia} filter={filter} copy={copy}
          onSources={onSources} onApplyStarterPack={onApplyStarterPack} onResetFilter={() => { setSelectedChannel(null); setFilter('all'); }} />
      )}

      {catalog.showContinueListening && (
        <MediaContinueListeningShelf items={catalog.continueListening} activeAudioUrl={activeAudioUrl}
          copy={copy} onPlayAudioWithQueue={playAudioWithQueue} />
      )}

      {catalog.showShortsShelf && <MediaShortsShelf items={catalog.clipsPreview} onOpenClipTheater={openClipTheater} />}

      {catalog.showVideos && (
        <MediaVideoSection filter={filter} videoItems={catalog.videoItems} activeVideoEntry={activeVideoEntry}
          videoLimit={catalog.videoLimit} copy={copy} onShowAllVideo={() => { setFilter('video'); setPlayingUrl(undefined); }}
          onLoadMore={() => catalog.setVideoLimit(n => n + 12)} renderVideoCard={renderVideoCard} />
      )}

      {catalog.showAudio && (
        <MediaAudioSection filter={filter} audioItems={catalog.audioItems} audioLimit={catalog.audioLimit} copy={copy}
          onShowAllAudio={() => { setFilter('audio'); setPlayingUrl(undefined); }}
          onLoadMore={() => catalog.setAudioLimit(n => n + 12)} renderAudioCard={renderAudioCard} />
      )}

      {catalog.otherCountryMediaCount > 0 && filter !== 'clips' && filter !== 'radio' && !catalog.hasSearchQuery && (
        <MediaOtherCountriesSection videos={catalog.visibleOtherCountryVideos} audio={catalog.visibleOtherCountryAudio}
          renderVideoCard={renderVideoCard} renderAudioCard={renderAudioCard} />
      )}

      {catalog.hasAnyMedia && filter !== 'clips' && filter !== 'radio' && !catalog.hasSearchQuery
        && (catalog.discoverChannels.length > 0 || catalog.contextualPacks.length > 0) && (
        <MediaDiscoverySection copy={copy} packs={catalog.contextualPacks} discoverChannels={catalog.discoverChannels}
          onSources={onSources} onApplyStarterPack={onApplyStarterPack} onToggleSubscribe={onToggleSubscribe} />
      )}
    </section>
  );
}

import { ChevronDown, ChevronRight, Globe, Headphones, Layers, Play } from 'lucide-react';
import type React from 'react';
import { formatAudioClock } from '../../lib/audio/audioTypes';
import { STARTER_PACKS } from '../../lib/feeds/catalog';
import { useI18n } from '../../lib/i18n/i18n';
import type { getMediaCopy } from '../../lib/i18n/mediaCopy';
import type { PlayableMedia } from '../../lib/reader/articleMedia';
import {
  selectMediaStarterPacks,
  type extractContinueListening,
  type MediaEntry,
  type MediaTabFilter,
} from '../../lib/search/clipsEngine';
import type { NewsArticle } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { ViewStatus } from '../shell/ViewStatus';
import { SourceIcon } from '../sources/SourceIcon';
import { MediaStarterPackGrid } from './MediaDiscoverySection';

type MediaCopy = ReturnType<typeof getMediaCopy>;
type ContinueListeningItem = ReturnType<typeof extractContinueListening>[number];

export function MediaEmptyNotice({
  variant,
  loading,
  hasActiveSources,
  hasAnyMedia,
  filter,
  copy,
  onSources,
  onApplyStarterPack,
  onResetFilter,
}: {
  variant: 'clips' | 'empty' | 'format';
  loading: boolean;
  hasActiveSources?: boolean;
  hasAnyMedia: boolean;
  filter: MediaTabFilter;
  copy: MediaCopy;
  onSources: () => void;
  onApplyStarterPack?: (sourceIds: readonly string[]) => void;
  onResetFilter: () => void;
}) {
  const { lang, t } = useI18n();
  if ((variant === 'clips' || variant === 'empty') && loading) {
    return <ViewStatus title={t('mediaLoading')} />;
  }
  const heading = variant === 'clips'
    ? copy.emptyClipsTitle
    : variant === 'format'
      ? (filter === 'audio' ? copy.emptyAudioTitle : copy.emptyVideoTitle)
      : (hasActiveSources === false ? t('mediaEmptyNoSources') : t('mediaEmpty'));
  const hint = variant === 'clips'
    ? copy.emptyClipsHint
    : variant === 'format'
      ? (filter === 'audio' ? copy.emptyAudioHint : copy.emptyVideoHint)
      : t('mediaStarterHint');
  const packsFilter = variant === 'clips' ? 'clips' : filter;
  return (
    <div className="space-y-5 border-t border-[var(--line)] pt-5">
      <div className="space-y-1.5">
        <h2 className={`text-xl tracking-tight text-[var(--ink)] ${variant === 'empty' ? 'font-extrabold' : 'font-bold'}`}>
          {heading}
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)]">{hint}</p>
      </div>
      <MediaStarterPackGrid
        packs={selectMediaStarterPacks(STARTER_PACKS, lang, packsFilter)}
        onApplyStarterPack={onApplyStarterPack}
      />
      <div className={variant === 'empty' ? 'pt-1' : 'flex flex-wrap gap-2'}>
        <button type="button" className="primary-action inline-flex items-center gap-2" onClick={onSources}>
          <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('mediaManageSources')}
        </button>
        {variant === 'clips' && hasAnyMedia && (
          <button type="button" className="choice-pill" onClick={onResetFilter}>
            {t('mediaFilterAll')}
          </button>
        )}
        {variant === 'format' && (
          <button type="button" className="choice-pill" onClick={onResetFilter}>
            {t('sourcesResetFilters')}
          </button>
        )}
      </div>
    </div>
  );
}

export function MediaContinueListeningShelf({
  items,
  activeAudioUrl,
  copy,
  onPlayAudioWithQueue,
}: {
  items: readonly ContinueListeningItem[];
  activeAudioUrl?: string;
  copy: MediaCopy;
  onPlayAudioWithQueue: (article: NewsArticle, media: PlayableMedia) => void;
}) {
  return (
    <section aria-labelledby="media-continue-heading" className="screen-entry space-y-3">
      <h2 id="media-continue-heading" className="text-lg font-bold tracking-tight text-[var(--ink)]">
        {copy.continueListening}
      </h2>
      <ul className="media-shorts-shelf -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {items.map(({ entry: { article, media }, progressPct, remainingSec, seconds }) => {
          const isPlaying = activeAudioUrl === media.url;
          const remainingMin = Math.max(1, Math.ceil(remainingSec / 60));
          return (
            <li key={media.url} className="w-[17rem] shrink-0 sm:w-[19rem]">
              <button
                type="button"
                onClick={() => onPlayAudioWithQueue(article, media)}
                className={`settings-group article-card-interactive flex w-full items-center gap-3 p-3 text-left ${
                  isPlaying ? 'ring-1 ring-[var(--accent)]/50' : ''
                }`}
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-900 text-white">
                  {article.imageUrl ? (
                    <ArticleImage
                      src={article.imageUrl}
                      alt=""
                      sourceShortCode={article.sourceShortCode}
                      sourceColor={article.sourceColor}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center">
                      <Headphones size={20} aria-hidden="true" />
                    </span>
                  )}
                  <span className="absolute inset-0 grid place-items-center bg-black/30">
                    <Play size={15} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-[11px] font-semibold text-[var(--muted)]">{article.sourceName}</p>
                  <p className="line-clamp-1 text-sm font-bold text-[var(--ink)]">{article.title}</p>
                  <div className="flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--control)]">
                      <div className="h-full bg-[var(--accent)]" style={{ width: `${progressPct}%` }} />
                    </div>
                    <span className="shrink-0 text-[10.5px] font-semibold text-[var(--accent)] tabular-nums">
                      {remainingSec > 0 ? copy.remainingMin(remainingMin) : formatAudioClock(seconds)}
                    </span>
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MediaShortsShelf({
  items,
  onOpenClipTheater,
}: {
  items: readonly MediaEntry[];
  onOpenClipTheater: (url?: string) => void;
}) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="clips-shelf-heading" className="screen-entry space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="clips-shelf-heading" className="text-xl font-bold tracking-tight text-[var(--ink)]">
          {t('mediaShortClips')}
        </h2>
        <button
          type="button"
          className="choice-pill inline-flex items-center gap-1"
          onClick={() => onOpenClipTheater(undefined)}
        >
          {t('mediaAllClips')}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      <ul className="media-shorts-shelf -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {items.slice(0, 12).map(({ article, media }) => (
          <li key={media.url} className="w-[9.75rem] shrink-0 snap-start sm:w-[11.25rem]">
            <button
              type="button"
              aria-label={article.title}
              onClick={() => onOpenClipTheater(media.url)}
              className="media-short-card group relative block aspect-[9/16] w-full overflow-hidden rounded-[var(--card-radius)] bg-slate-900 text-left text-white shadow-sm"
            >
              <ArticleImage
                src={article.imageUrl}
                alt=""
                sourceShortCode={article.sourceShortCode}
                sourceColor={article.sourceColor}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/15" />
              <span className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/55 backdrop-blur-sm transition-transform group-hover:scale-110">
                <Play size={14} fill="currentColor" className="translate-x-0.5" aria-hidden="true" />
              </span>
              <div className="absolute inset-x-0 bottom-0 space-y-1 p-3">
                <div className="flex items-center gap-1.5">
                  <SourceIcon
                    source={{ id: article.sourceId, shortCode: article.sourceShortCode, accentColor: article.sourceColor }}
                    size="h-5 w-5"
                    rounded="rounded-full"
                  />
                  <span className="truncate text-[11px] font-semibold text-white/90">{article.sourceName}</span>
                </div>
                <p className="line-clamp-2 text-xs font-bold leading-snug text-white">{article.title}</p>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MediaOtherCountriesSection({
  videos,
  audio,
  renderVideoCard,
  renderAudioCard,
}: {
  videos: readonly MediaEntry[];
  audio: readonly MediaEntry[];
  renderVideoCard: (entry: MediaEntry, featured?: boolean) => React.ReactNode;
  renderAudioCard: (entry: MediaEntry) => React.ReactNode;
}) {
  const { t } = useI18n();
  const count = videos.length + audio.length;
  return (
    <details data-testid="more-other-countries" className="cluster-disclosure settings-group overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold text-[var(--ink)] select-none hover:bg-[var(--control)]/40">
        <span className="flex items-center gap-2 min-w-0">
          <Globe size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
          <span className="truncate">{t('moreOtherCountries')}</span>
          <span className="shrink-0 text-xs font-medium text-[var(--muted)] tabular-nums">({count})</span>
        </span>
        <ChevronDown size={16} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
      </summary>
      <div className="space-y-5 border-t border-[var(--line)] p-4">
        <p className="text-xs text-[var(--muted)]">{t('moreOtherCountriesHint')}</p>
        {videos.length > 0 && (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {videos.slice(0, 6).map(entry => renderVideoCard(entry, false))}
          </ul>
        )}
        {audio.length > 0 && (
          <ul className="grid gap-3.5 md:grid-cols-2">
            {audio.slice(0, 6).map(renderAudioCard)}
          </ul>
        )}
      </div>
    </details>
  );
}

export function MediaVideoSection({
  filter,
  videoItems,
  activeVideoEntry,
  videoLimit,
  copy,
  onShowAllVideo,
  onLoadMore,
  renderVideoCard,
}: {
  filter: MediaTabFilter;
  videoItems: readonly MediaEntry[];
  activeVideoEntry?: MediaEntry;
  videoLimit: number;
  copy: MediaCopy;
  onShowAllVideo: () => void;
  onLoadMore: () => void;
  renderVideoCard: (entry: MediaEntry, featured?: boolean) => React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="media-video-heading" className="screen-entry space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="media-video-heading" className="text-xl font-bold tracking-tight text-[var(--ink)]">{t('mediaVideoSection')}</h2>
        {filter === 'all' && videoItems.length > 6 && (
          <button type="button" className="choice-pill inline-flex items-center gap-1" onClick={onShowAllVideo}>
            {t('mediaAllVideo')}<ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {activeVideoEntry && renderVideoCard(activeVideoEntry, true)}
        {(filter === 'all' ? videoItems.slice(0, 6) : videoItems.slice(0, videoLimit))
          .filter(({ media }) => media.url !== activeVideoEntry?.media.url)
          .map(entry => renderVideoCard(entry, false))}
      </ul>
      {filter === 'video' && videoItems.length > videoLimit && (
        <div className="flex justify-center pt-1">
          <button type="button" className="choice-pill" onClick={onLoadMore}>
            {copy.showMore} ({videoItems.length - videoLimit})
          </button>
        </div>
      )}
    </section>
  );
}

export function MediaAudioSection({
  filter,
  audioItems,
  audioLimit,
  copy,
  onShowAllAudio,
  onLoadMore,
  renderAudioCard,
}: {
  filter: MediaTabFilter;
  audioItems: readonly MediaEntry[];
  audioLimit: number;
  copy: MediaCopy;
  onShowAllAudio: () => void;
  onLoadMore: () => void;
  renderAudioCard: (entry: MediaEntry) => React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="media-audio-heading" className="screen-entry space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="media-audio-heading" className="text-xl font-bold tracking-tight text-[var(--ink)]">{t('mediaAudioSection')}</h2>
        {filter === 'all' && audioItems.length > 4 && (
          <button type="button" className="choice-pill inline-flex items-center gap-1" onClick={onShowAllAudio}>
            {t('mediaAllAudio')}<ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className="grid gap-3.5 md:grid-cols-2">
        {(filter === 'all' ? audioItems.slice(0, 4) : audioItems.slice(0, audioLimit)).map(renderAudioCard)}
      </ul>
      {filter === 'audio' && audioItems.length > audioLimit && (
        <div className="flex justify-center pt-1">
          <button type="button" className="choice-pill" onClick={onLoadMore}>
            {copy.showMore} ({audioItems.length - audioLimit})
          </button>
        </div>
      )}
    </section>
  );
}

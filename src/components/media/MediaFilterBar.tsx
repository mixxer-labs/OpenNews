import { Layers, Search, X } from 'lucide-react';
import type React from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import type { getMediaCopy } from '../../lib/i18n/mediaCopy';
import type { MediaTabFilter } from '../../lib/search/clipsEngine';

type MediaCopy = ReturnType<typeof getMediaCopy>;

const FILTER_KEYS: MediaTabFilter[] = ['all', 'video', 'audio', 'radio', 'clips'];

export function MediaFilterBar({
  filter,
  filterLabels,
  filterCounts,
  hasAnyMedia,
  showRadioHub,
  mediaQuery,
  copy,
  clipsButtonRef,
  onSelectFilter,
  onQueryChange,
  onSources,
}: {
  filter: MediaTabFilter;
  filterLabels: Record<MediaTabFilter, string>;
  filterCounts: Record<MediaTabFilter, number>;
  hasAnyMedia: boolean;
  showRadioHub: boolean;
  mediaQuery: string;
  copy: MediaCopy;
  clipsButtonRef: React.RefObject<HTMLButtonElement | null>;
  onSelectFilter: (key: MediaTabFilter) => void;
  onQueryChange: (query: string) => void;
  onSources: () => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 id="media-heading" className="screen-title">{t('mediaTitle')}</h1>
          <p className="screen-subtitle">{t('mediaSubtitle')}</p>
        </div>
        {hasAnyMedia && (
          <button
            type="button"
            className="choice-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap"
            onClick={onSources}
          >
            <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('mediaManageSources')}</span>
            <span className="sm:hidden">{t('sourcesTitle')}</span>
          </button>
        )}
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="overflow-x-auto -mx-1 px-1">
          <div
            className="segmented-control sliding-tabs media-tabs min-w-max"
            role="group"
            aria-label={t('mediaTitle')}
            style={{
              '--tab-count': FILTER_KEYS.length,
              '--tab-index': Math.max(0, FILTER_KEYS.indexOf(filter)),
            } as React.CSSProperties}
          >
            <span className="tab-track" aria-hidden="true">
              <span className="tab-selection" />
            </span>
            {FILTER_KEYS.map(key => {
              const count = filterCounts[key];
              return (
                <button
                  key={key}
                  ref={key === 'clips' ? clipsButtonRef : undefined}
                  type="button"
                  className="choice-pill whitespace-nowrap"
                  aria-pressed={filter === key}
                  onClick={() => onSelectFilter(key)}
                >
                  <span>{filterLabels[key]}</span>
                  {(hasAnyMedia || key === 'radio') && key !== 'all' && count > 0 && (
                    <span className="ml-1 hidden text-[11px] opacity-65 tabular-nums sm:inline">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {(hasAnyMedia || showRadioHub) && (
          <div className="relative w-full sm:w-64 lg:w-72">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={mediaQuery}
              onChange={e => onQueryChange(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="preference-input discover-search-input w-full rounded-full pr-10 text-sm"
            />
            {mediaQuery && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label={t('clear')}
                className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

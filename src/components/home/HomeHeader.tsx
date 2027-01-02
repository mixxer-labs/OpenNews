import React, { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, Check, Columns2, Download, Filter, Headphones, LoaderCircle, MoreHorizontal, Plus, RefreshCw, X } from 'lucide-react';
import { FEED_DENSITIES, HOME_TABS, type FeedDensity, type HomeTab } from '../../lib/storage/preferences';
import type { AppLanguage } from '../../types/news';

const DENSITY_LABELS: Record<AppLanguage, { heading: string; compact: string; comfortable: string; magazine: string; textOnly: string }> = {
  de: { heading: 'Dichte', compact: 'Kompakt', comfortable: 'Komfortabel', magazine: 'Magazin', textOnly: 'Nur lesen (ohne Medien)' },
  en: { heading: 'Density', compact: 'Compact', comfortable: 'Comfortable', magazine: 'Magazine', textOnly: 'Read-only (hide media)' },
  fr: { heading: 'Densité', compact: 'Compact', comfortable: 'Confortable', magazine: 'Magazine', textOnly: 'Lecture seule (masquer médias)' },
  es: { heading: 'Densidad', compact: 'Compacto', comfortable: 'Cómodo', magazine: 'Revista', textOnly: 'Solo lectura (ocultar medios)' },
  it: { heading: 'Densità', compact: 'Compatto', comfortable: 'Confortevole', magazine: 'Rivista', textOnly: 'Solo lettura (nascondi media)' },
  pt: { heading: 'Densidade', compact: 'Compacto', comfortable: 'Confortável', magazine: 'Revista', textOnly: 'Só leitura (ocultar mídia)' },
};
import { useI18n } from '../../lib/i18n/i18n';
import type { SmartFeed } from '../../lib/search/smartFeeds';
import type { OfflinePackProgress } from '../../lib/reader/offlinePack';
import { triggerHaptic } from '../../lib/platform/haptics';

interface HomeHeaderProps {
  hasActiveSources: boolean;
  isLoading: boolean;
  lastUpdatedAt?: number | null;
  selectedCategory: HomeTab;
  onSelectCategory: (cat: HomeTab) => void;
  onResetTopicFilter: () => void;
  onOpenBriefing?: () => void;
  briefingPlaying: boolean;
  smartFeeds: SmartFeed[];
  activeSmartFeed: SmartFeed | null;
  onSelectSmartFeed?: (id: string | null) => void;
  onCreateSmartFeed?: () => void;
  offlineLinks?: ReadonlySet<string>;
  offlinePackProgress: OfflinePackProgress | null;
  onDownloadOfflinePack?: () => void;
  onCancelOfflinePack?: () => void;
  feedDensity?: FeedDensity;
  onChangeDensity?: (density: FeedDensity) => void;
  hideMedia?: boolean;
  onToggleHideMedia?: () => void;
  desktopPaneOpen?: boolean;
  onToggleDesktopPane?: () => void;
  onRefresh: (force?: boolean) => Promise<void>;
}

export function HomeHeader({
  hasActiveSources,
  isLoading,
  lastUpdatedAt,
  selectedCategory,
  onSelectCategory,
  onResetTopicFilter,
  onOpenBriefing,
  briefingPlaying,
  smartFeeds,
  activeSmartFeed,
  onSelectSmartFeed,
  onCreateSmartFeed,
  offlineLinks,
  offlinePackProgress,
  onDownloadOfflinePack,
  onCancelOfflinePack,
  feedDensity = 'comfortable',
  onChangeDensity,
  hideMedia = false,
  onToggleHideMedia,
  desktopPaneOpen = false,
  onToggleDesktopPane,
  onRefresh,
}: HomeHeaderProps) {
  const { lang, t, homeTabLabel, formatHeaderDate, formatTime } = useI18n();
  const densityCopy = DENSITY_LABELS[lang] ?? DENSITY_LABELS.de;
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!moreMenuRef.current?.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [moreMenuOpen]);

  return (
    <div className="screen-heading items-center gap-y-1.5 sm:items-end sm:gap-y-2.5">
      <div className="min-w-0">
        <h1 className="!text-[1.4rem] !leading-tight sm:!text-[clamp(1.9rem,8vw,2.75rem)] sm:!leading-[1.09]">{t('homeTitle')}</h1>
        <p className="mt-0.5 hidden flex-wrap items-center gap-x-1.5 tabular-nums sm:flex">
          <span>{formatHeaderDate(new Date())}</span>
          {lastUpdatedAt && !isLoading && hasActiveSources && (
            <>
              <span aria-hidden="true">·</span>
              <span>{t('homeUpdatedAt', { time: formatTime(lastUpdatedAt) })}</span>
            </>
          )}
        </p>
        {lastUpdatedAt && !isLoading && hasActiveSources && (
          <p className="sr-only sm:hidden">{t('homeUpdatedAt', { time: formatTime(lastUpdatedAt) })}</p>
        )}
      </div>
      {hasActiveSources && (
        <div className="home-header-actions">
          <div
            role="group"
            aria-label={t('homeTabsAria')}
            className="segmented-control sliding-tabs home-segmented"
            style={{ '--tab-count': HOME_TABS.length, '--tab-index': HOME_TABS.indexOf(selectedCategory) } as React.CSSProperties}
          >
            <span className="tab-track" aria-hidden="true"><span className="tab-selection" /></span>
            {HOME_TABS.map(cat => (
              <button
                key={cat}
                type="button"
                aria-pressed={!activeSmartFeed && selectedCategory === cat}
                onClick={() => {
                  if (activeSmartFeed || selectedCategory !== cat) triggerHaptic('selection');
                  onSelectSmartFeed?.(null);
                  onSelectCategory(cat);
                  if (cat !== 'today') onResetTopicFilter();
                }}
                className="choice-pill whitespace-nowrap"
              >
                {homeTabLabel(cat)}
              </button>
            ))}
          </div>
          <div className="home-action-buttons flex shrink-0 items-center gap-1">
            {onToggleDesktopPane && (
              <button
                type="button"
                data-testid="desktop-split-pane-toggle"
                aria-pressed={desktopPaneOpen}
                aria-label={lang === 'en' ? 'Split view' : 'Lesespalte'}
                title={lang === 'en' ? 'Split view' : 'Lesespalte'}
                onClick={() => {
                  triggerHaptic('selection');
                  onToggleDesktopPane();
                }}
                className={`hidden min-h-[44px] items-center justify-center rounded-full px-2.5 text-sm transition-colors xl:inline-flex ${
                  desktopPaneOpen
                    ? 'bg-[var(--control)] font-semibold text-[var(--ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Columns2 size={16} aria-hidden="true" />
              </button>
            )}
            {onOpenBriefing && (
              <button
                className="briefing-trigger rounded-full px-2.5"
                type="button"
                aria-haspopup="dialog"
                onClick={onOpenBriefing}
              >
                <Headphones size={16} className={briefingPlaying ? 'text-[var(--accent)]' : undefined} aria-hidden="true" />
                <span>{t('briefingTrigger')}</span>
              </button>
            )}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                data-testid="home-more-menu-btn"
                className="briefing-trigger relative rounded-full px-2.5"
                aria-haspopup="menu"
                aria-expanded={moreMenuOpen}
                aria-label={t('moreLabel')}
                title={t('moreLabel')}
                onClick={() => {
                  triggerHaptic('selection');
                  setMoreMenuOpen(prev => !prev);
                }}
              >
                {offlinePackProgress && offlinePackProgress.total > 0 ? (
                  <LoaderCircle size={17} className="animate-spin text-[var(--accent)]" aria-hidden="true" />
                ) : (
                  <MoreHorizontal size={18} aria-hidden="true" />
                )}
              </button>

              {moreMenuOpen && (
                <div
                  role="menu"
                  data-testid="home-more-menu"
                  className="absolute right-0 top-full z-40 mt-2 w-72 origin-top-right rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-xl"
                >
                  {smartFeeds.length > 0 && (
                    <div className="space-y-0.5 pb-1">
                      {smartFeeds.map(feed => {
                        const active = activeSmartFeed?.id === feed.id;
                        return (
                          <button
                            key={feed.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            data-testid={`smart-feed-tab-${feed.id}`}
                            onClick={() => {
                              triggerHaptic('selection');
                              onSelectSmartFeed?.(active ? null : feed.id);
                              setMoreMenuOpen(false);
                            }}
                            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                              active
                                ? 'bg-[var(--control)] font-semibold text-[var(--ink)]'
                                : 'text-[var(--ink)] hover:bg-[var(--control)]/70'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <Filter size={15} className={active ? 'shrink-0 text-[var(--accent)]' : 'shrink-0 text-[var(--muted)]'} aria-hidden="true" />
                              <span className="truncate">{feed.name}</span>
                            </span>
                            {active && <Check size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {onCreateSmartFeed && (
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="create-smart-feed-btn"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onCreateSmartFeed();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]/70"
                    >
                      <Plus size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                      <span>{t('smartFeedCreate')}</span>
                    </button>
                  )}

                  {onDownloadOfflinePack && (
                    <>
                      <div className="my-1 border-t border-[var(--line)]" role="separator" />
                      {offlinePackProgress && offlinePackProgress.total > 0 ? (
                        <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-[var(--ink)]">
                          <span className="flex min-w-0 items-center gap-2.5 tabular-nums">
                            <LoaderCircle size={15} className="shrink-0 animate-spin text-[var(--accent)]" aria-hidden="true" />
                            <span className="truncate">
                              {t('offlinePackDownloading', {
                                done: offlinePackProgress.completed,
                                total: offlinePackProgress.total,
                              })}
                            </span>
                          </span>
                          {onCancelOfflinePack && (
                            <button
                              type="button"
                              onClick={() => {
                                onCancelOfflinePack();
                                setMoreMenuOpen(false);
                              }}
                              aria-label={t('cancel')}
                              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--ink)]"
                            >
                              <X size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          role="menuitem"
                          data-testid="offline-pack-btn"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            onDownloadOfflinePack();
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]/70"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Download size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                            <span className="truncate">{t('offlinePackBtnShort')}</span>
                          </span>
                          {offlineLinks && offlineLinks.size > 0 && (
                            <span className="shrink-0 text-xs font-medium text-[var(--muted)] tabular-nums">
                              {offlineLinks.size}
                            </span>
                          )}
                        </button>
                      )}
                    </>
                  )}

                  {onChangeDensity && (
                    <>
                      <div className="my-1 border-t border-[var(--line)]" role="separator" />
                      <div className="px-2.5 py-1.5" role="group" aria-label={densityCopy.heading}>
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">
                          {densityCopy.heading}
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {FEED_DENSITIES.map(mode => (
                            <button
                              key={mode}
                              type="button"
                              role="menuitemradio"
                              aria-checked={feedDensity === mode}
                              data-testid={`density-option-${mode}`}
                              onClick={() => {
                                triggerHaptic('selection');
                                onChangeDensity(mode);
                                setMoreMenuOpen(false);
                              }}
                              className={`min-h-[36px] rounded-lg px-1.5 text-[11px] font-semibold transition-colors ${
                                feedDensity === mode
                                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                  : 'bg-[var(--control)] text-[var(--ink)] hover:opacity-85'
                              }`}
                            >
                              {densityCopy[mode]}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {onToggleHideMedia && (
                    <>
                      <div className="my-1 border-t border-[var(--line)]" role="separator" />
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={hideMedia}
                        data-testid="home-text-only-toggle"
                        onClick={() => {
                          triggerHaptic('toggle');
                          onToggleHideMedia();
                          setMoreMenuOpen(false);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]/70"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <BookOpenCheck size={15} className={hideMedia ? 'shrink-0 text-[var(--accent)]' : 'shrink-0 text-[var(--muted)]'} aria-hidden="true" />
                          <span className="truncate">{densityCopy.textOnly}</span>
                        </span>
                        {hideMedia && <Check size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />}
                      </button>
                    </>
                  )}

                  <div className="my-1 border-t border-[var(--line)]" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="home-menu-refresh-btn"
                    disabled={isLoading}
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void onRefresh(true);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--control)]/70 disabled:opacity-50"
                  >
                    <RefreshCw
                      size={15}
                      className={`shrink-0 text-[var(--muted)] ${isLoading ? 'animate-spin text-[var(--accent)]' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{t('refresh')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

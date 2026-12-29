import { Bell, BookmarkCheck, BookmarkPlus, Check, Clock, Copy, ExternalLink, Layers, Lock, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import { useI18n } from '../../lib/i18n/i18n';
import { computeWhatsNewDiff } from '../../lib/ai/whatsNew';
import {
  followStory,
  markFollowedStorySeen,
  readFollowedStories,
  toggleFollowAlert,
  unfollowStory,
  writeFollowedStories,
  type FollowedStoryEntry,
} from '../../lib/stories/followedStories';
import { analyzeStoryBlindspot, getSourceFact } from '../../lib/feeds/sourceFacts';
import { getStoryCopy } from '../../lib/stories/storyCopy';
import { buildStoryDetailViewModel, storyHashFor } from '../../lib/stories/storyViewModel';
import type { AppLanguage, NewsArticle } from '../../types/news';
import { SourceIcon } from '../sources/SourceIcon';

const WHATS_NEW_COPY: Record<AppLanguage, { heading: (count: number) => string }> = {
  de: { heading: n => `Was ist neu? (${n} neue ${n === 1 ? 'Quelle' : 'Quellen'})` },
  en: { heading: n => `What’s new? (${n} new ${n === 1 ? 'report' : 'reports'})` },
  fr: { heading: n => `Nouveautés (${n})` },
  es: { heading: n => `¿Qué hay de nuevo? (${n})` },
  it: { heading: n => `Novità (${n})` },
  pt: { heading: n => `Novidades (${n})` },
};

export interface StoryDetailModalProps {
  story: HomeStory;
  onOpenReport: (article: NewsArticle) => void;
  onClose: () => void;
}

export function StoryDetailModal({ story, onOpenReport, onClose }: StoryDetailModalProps) {
  const { lang, formatRelative } = useI18n();
  const copy = getStoryCopy(lang);
  const vm = useMemo(() => buildStoryDetailViewModel(story), [story]);
  const blindspot = useMemo(() => analyzeStoryBlindspot(story.reports), [story.reports]);
  const [activeTab, setActiveTab] = useState<'headlines' | 'timeline'>('headlines');
  const [copied, setCopied] = useState(false);
  const [followedEntries, setFollowedEntries] = useState<FollowedStoryEntry[]>(() => readFollowedStories());
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const followedEntry = followedEntries.find(e => e.storyId === vm.storyId) ?? null;
  const [previousSeenAt] = useState<number | null>(() => {
    const existing = readFollowedStories().find(e => e.storyId === vm.storyId);
    return existing ? existing.lastActivityAt : null;
  });
  const whatsNew = useMemo(
    () => (previousSeenAt !== null ? computeWhatsNewDiff(story.reports, previousSeenAt) : null),
    [story.reports, previousSeenAt],
  );
  const whatsNewCopy = WHATS_NEW_COPY[lang] ?? WHATS_NEW_COPY.de;

  useEffect(() => {
    setFollowedEntries(prev => {
      if (!prev.some(e => e.storyId === vm.storyId)) return prev;
      const next = markFollowedStorySeen(prev, story);
      writeFollowedStories(next);
      return next;
    });
  }, [story, vm.storyId]);

  const handleToggleFollow = () => {
    setFollowedEntries(prev => {
      const next = prev.some(e => e.storyId === vm.storyId)
        ? unfollowStory(prev, vm.storyId)
        : followStory(prev, story);
      writeFollowedStories(next);
      return next;
    });
  };

  const handleToggleAlert = () => {
    if (!followedEntry) return;
    setFollowedEntries(prev => {
      const next = toggleFollowAlert(prev, vm.storyId, !followedEntry.alertEnabled);
      writeFollowedStories(next);
      return next;
    });
  };

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    return () => {
      const prev = previousFocusRef.current;
      if (prev && document.body.contains(prev)) {
        prev.focus();
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const handleCopyDeepLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}${storyHashFor(vm.storyId)}`;
    try {
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const items = activeTab === 'headlines' ? vm.reports : vm.timeline;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-detail-title"
        data-testid="story-detail-modal"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] border border-[var(--line)] bg-[var(--panel)] shadow-2xl sm:rounded-[28px]"
        onClick={event => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-5 py-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--muted)] tabular-nums">
              <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                <Layers size={13} aria-hidden="true" />
                {copy.title}
              </span>
              <span aria-hidden="true">·</span>
              <span>{copy.publishersCount(vm.publisherCount)}</span>
              {vm.reportCount !== vm.publisherCount && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{copy.reportsCount(vm.reportCount)}</span>
                </>
              )}
              {vm.freeCount > 0 && vm.paywalledCount > 0 && (
                <span className="rounded-full bg-[var(--control)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink)]">
                  {copy.freeFirstBadge}
                </span>
              )}
            </div>
            <h2 id="story-detail-title" className="text-lg font-extrabold leading-snug text-[var(--ink)] sm:text-xl">
              {vm.lead.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyDeepLink()}
              aria-label={copy.copyLink}
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--ink)]"
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={copy.close}
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--panel-2)] text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-2.5">
          <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="story-tab-headlines"
            aria-pressed={activeTab === 'headlines'}
            onClick={() => setActiveTab('headlines')}
            className={`choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold ${
              activeTab === 'headlines' ? 'is-active' : ''
            }`}
          >
            <Layers size={13} aria-hidden="true" />
            <span>{copy.tabHeadlines}</span>
          </button>
          <button
            type="button"
            data-testid="story-tab-timeline"
            aria-pressed={activeTab === 'timeline'}
            onClick={() => setActiveTab('timeline')}
            className={`choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold ${
              activeTab === 'timeline' ? 'is-active' : ''
            }`}
          >
            <Clock size={13} aria-hidden="true" />
            <span>{copy.tabTimeline}</span>
          </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="story-follow-button"
              aria-pressed={Boolean(followedEntry)}
              onClick={handleToggleFollow}
              className={`choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold ${
                followedEntry ? 'is-active' : ''
              }`}
            >
              {followedEntry ? <BookmarkCheck size={13} aria-hidden="true" /> : <BookmarkPlus size={13} aria-hidden="true" />}
              <span>{followedEntry ? copy.followingStory : copy.followStory}</span>
            </button>
            {followedEntry && (
              <button
                type="button"
                data-testid="story-follow-alert-button"
                aria-pressed={followedEntry.alertEnabled}
                aria-label={copy.followAlertLabel}
                onClick={handleToggleAlert}
                className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border border-[var(--line)] ${
                  followedEntry.alertEnabled ? 'bg-[var(--accent)] text-[var(--accent-ink)]' : 'bg-[var(--panel-2)] text-[var(--muted)]'
                }`}
              >
                <Bell size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {whatsNew?.hasChanges && (
            <section
              data-testid="story-whats-new"
              className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs space-y-1.5"
            >
              <p className="font-bold text-[var(--ink)]">{whatsNewCopy.heading(whatsNew.newReports.length)}</p>
              <ul className="space-y-0.5 text-[var(--ink)]/90 list-disc pl-4">
                {whatsNew.summaryLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>
          )}
          {(blindspot.singleOwnershipType || blindspot.singleCountry) && (
            <div
              data-testid="story-blindspot-note"
              className="rounded-2xl border border-[var(--line)] bg-[var(--panel-2)]/70 px-3.5 py-2.5 text-xs text-[var(--muted)]"
            >
              <span className="font-bold text-[var(--ink)]">{copy.blindspotHeading}: </span>
              {[
                blindspot.singleOwnershipType
                  ? copy.blindspotOwnershipOnly(copy.ownershipLabel[blindspot.singleOwnershipType])
                  : null,
                blindspot.singleCountry ? copy.blindspotCountryOnly(blindspot.singleCountry) : null,
              ].filter(Boolean).join(' ')}
            </div>
          )}
          <ul
            data-testid={activeTab === 'headlines' ? 'story-headlines-list' : 'story-timeline-list'}
            className={activeTab === 'timeline' ? 'space-y-3 border-l-2 border-[var(--line)] pl-4' : 'space-y-2.5'}
          >
            {items.map(item => (
              <li
                key={item.article.id}
                className="rounded-2xl border border-[var(--line)] bg-[var(--panel-2)]/60 p-3.5 transition-colors hover:border-[var(--accent)]/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    <SourceIcon
                      source={{
                        id: item.article.sourceId,
                        shortCode: item.article.sourceShortCode,
                        accentColor: item.article.sourceColor,
                      }}
                      size="h-4 w-4 rounded-[4px] text-[7px]"
                    />
                    <span className="text-[var(--ink)]">{item.article.sourceName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-normal tabular-nums">{formatRelative(item.article.publishedAt)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.sameTextGroup && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        {copy.sameTextBadge}
                      </span>
                    )}
                    {item.paywalled ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--control)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted)]">
                        <Lock size={10} aria-hidden="true" />
                        {copy.paywallBadge}
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                        {copy.freeBadge}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenReport(item.article)}
                  className="mt-2 block w-full text-left text-sm font-bold leading-snug text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  {item.article.title}
                </button>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => onOpenReport(item.article)}
                    className="inline-flex min-h-7 min-w-7 items-center text-[var(--accent)] hover:underline"
                  >
                    {copy.openInReader}
                  </button>
                  {item.article.link && (
                    <a
                      href={item.article.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-7 min-w-7 items-center gap-1 text-[var(--muted)] hover:text-[var(--ink)] hover:underline"
                    >
                      <span>{copy.openOriginal}</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </div>
                {(() => {
                  const fact = getSourceFact(item.article.sourceId);
                  if (!fact) {
                    return (
                      <p className="mt-1.5 text-[11px] text-[var(--muted)]">
                        {copy.sourceUnchecked}
                      </p>
                    );
                  }
                  return (
                    <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <span>{copy.ownershipLabel[fact.ownershipType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{fact.country}</span>
                      <span aria-hidden="true">·</span>
                      <a
                        href={fact.evidenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-7 min-w-7 items-center underline hover:text-[var(--ink)]"
                      >
                        {copy.sourceEvidence}
                      </a>
                    </p>
                  );
                })()}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

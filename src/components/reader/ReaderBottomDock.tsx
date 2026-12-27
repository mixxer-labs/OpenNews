import {
  Bookmark,
  Check,
  CheckCircle2,
  Ellipsis,
  ExternalLink,
  Heart,
  Highlighter,
  ListPlus,
  Share2,
  Sparkles,
  Square,
  ThumbsDown,
  Volume2,
} from 'lucide-react';
import type { RefObject } from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import type { NewsArticle } from '../../types/news';
import { ReaderAudioBar } from './ReaderAudioBar';

export function ReaderQuoteToast({
  selectedQuote,
  quoteToast,
  onSaveQuote,
  onQuoteAsCard,
}: {
  selectedQuote: string;
  quoteToast: string;
  onSaveQuote: () => void;
  onQuoteAsCard: () => void;
}) {
  const { t } = useI18n();
  if (!selectedQuote && !quoteToast) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-24 z-30 flex justify-center px-4">
      {selectedQuote ? (
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSaveQuote}
            className="primary-action inline-flex min-h-11 items-center gap-2 px-4 shadow-xl"
          >
            <Highlighter size={16} aria-hidden="true" />{t('readerHighlightAdd')}
          </button>
          <button
            type="button"
            data-testid="reader-quote-card-btn"
            onClick={onQuoteAsCard}
            className="liquid-glass-dock inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[var(--ink)] shadow-xl"
          >
            <Share2 size={15} aria-hidden="true" />
            <span>{t('readerQuoteAsCard')}</span>
          </button>
        </div>
      ) : (
        <span role="status" className="liquid-glass-dock rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-lg">
          {quoteToast}
        </span>
      )}
    </div>
  );
}

export function ReaderBottomDock({
  article,
  speechState,
  speechLoading,
  speechActiveIndex,
  speechTotalBlocks,
  speechStatus,
  speechRate,
  sleepMinutes,
  canSpeak,
  isLiked,
  isBookmarked,
  inQueue,
  isRead,
  isDisliked,
  safeArticleHref,
  shareFeedback,
  actionsHidden,
  showSummary,
  summaryButtonRef,
  menuRef,
  onOpenSummary,
  onSpeechPrev,
  onSpeechTogglePause,
  onSpeechNext,
  onSpeechCycleRate,
  onSpeechCycleSleep,
  onSpeechStop,
  onSpeechStart,
  onToggleLike,
  onToggleBookmark,
  onShare,
  onToggleQueue,
  onToggleRead,
  onToggleDislike,
  onOpenShareCard,
}: {
  article: NewsArticle;
  speechState: 'idle' | 'playing' | 'paused';
  speechLoading: boolean;
  speechActiveIndex: number;
  speechTotalBlocks: number;
  speechStatus: string;
  speechRate: number;
  sleepMinutes: number;
  canSpeak: boolean;
  isLiked: boolean;
  isBookmarked: boolean;
  inQueue: boolean;
  isRead: boolean;
  isDisliked: boolean;
  safeArticleHref: string | undefined;
  shareFeedback: string | null;
  actionsHidden: boolean;
  showSummary: boolean;
  summaryButtonRef: RefObject<HTMLButtonElement | null>;
  menuRef: RefObject<HTMLDetailsElement | null>;
  onOpenSummary: () => void;
  onSpeechPrev: () => void;
  onSpeechTogglePause: () => void;
  onSpeechNext: () => void;
  onSpeechCycleRate: () => void;
  onSpeechCycleSleep: () => void;
  onSpeechStop: () => void;
  onSpeechStart: () => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onShare: () => void;
  onToggleQueue: (article: NewsArticle) => void;
  onToggleRead?: (article: NewsArticle) => void;
  onToggleDislike: (article: NewsArticle) => void;
  onOpenShareCard: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="reader-bottom-dock">
      {speechState !== 'idle' && (
        <ReaderAudioBar
          speechState={speechState}
          speechLoading={speechLoading}
          speechIndex={speechActiveIndex}
          totalBlocks={speechTotalBlocks}
          speechStatus={speechStatus}
          speechRate={speechRate}
          sleepMinutes={sleepMinutes}
          onPrev={onSpeechPrev}
          onTogglePause={onSpeechTogglePause}
          onNext={onSpeechNext}
          onCycleRate={onSpeechCycleRate}
          onCycleSleep={onSpeechCycleSleep}
          onStop={onSpeechStop}
        />
      )}
      <div
        role="toolbar"
        className="reader-actions"
        aria-label={t('readerMoreActions')}
        data-scroll-hidden={actionsHidden && !showSummary && !shareFeedback && speechState === 'idle'}
      >
        <button
          ref={summaryButtonRef}
          type="button"
          className="glass-icon"
          aria-label={t('readerSummary')}
          aria-haspopup="dialog"
          aria-controls="reader-summary"
          onClick={onOpenSummary}
        >
          <Sparkles size={19} aria-hidden="true" />
        </button>
        {canSpeak && (
          <button
            type="button"
            className="glass-icon"
            aria-label={speechState !== 'idle' ? t('readerStopAloud') : t('readerReadAloud')}
            aria-pressed={speechState !== 'idle'}
            onClick={() => (speechState !== 'idle' ? onSpeechStop() : onSpeechStart())}
          >
            {speechState !== 'idle'
              ? <Square size={17} className="text-[var(--accent)]" fill="currentColor" aria-hidden="true" />
              : <Volume2 size={19} aria-hidden="true" />}
          </button>
        )}
        <button
          type="button"
          className="glass-icon reaction-btn"
          data-active={isLiked || undefined}
          aria-label={isLiked ? t('unlike') : t('like')}
          aria-pressed={isLiked}
          onClick={() => onToggleLike(article)}
        >
          <Heart size={19} className={isLiked ? 'fill-current text-rose-500 dark:text-rose-400' : undefined} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="glass-icon reaction-btn"
          data-active={isBookmarked || undefined}
          aria-label={isBookmarked ? t('unbookmark') : t('bookmark')}
          aria-pressed={isBookmarked}
          onClick={() => onToggleBookmark(article)}
        >
          <Bookmark size={19} className={isBookmarked ? 'fill-current text-[var(--accent)]' : undefined} aria-hidden="true" />
        </button>
        <button type="button" className="glass-icon" aria-label={t('share')} onClick={onShare}>
          <Share2 size={19} aria-hidden="true" />
        </button>
        {shareFeedback && <span className="reader-share-feedback" role="status">{shareFeedback}</span>}
        <details ref={menuRef} className="reader-menu">
          <summary className="glass-icon" aria-label={t('readerMoreActions')}>
            <Ellipsis size={20} aria-hidden="true" />
          </summary>
          <div className="settings-group">
            <button
              type="button"
              className="preference-row settings-link"
              aria-pressed={inQueue}
              onClick={() => {
                onToggleQueue(article);
                if (menuRef.current) menuRef.current.open = false;
              }}
            >
              {inQueue ? <Check aria-hidden="true" /> : <ListPlus aria-hidden="true" />}
              <span>{inQueue ? t('readerQueueAdded') : t('readerQueueAdd')}</span>
            </button>
            {onToggleRead && (
              <button
                type="button"
                className="preference-row settings-link"
                aria-pressed={isRead}
                onClick={() => {
                  onToggleRead(article);
                  if (menuRef.current) menuRef.current.open = false;
                }}
              >
                <CheckCircle2 aria-hidden="true" />
                <span>{isRead ? t('markUnread') : t('markRead')}</span>
              </button>
            )}
            <button type="button" className="preference-row settings-link" aria-pressed={isDisliked} onClick={() => onToggleDislike(article)}>
              <ThumbsDown aria-hidden="true" /><span>{t('readerLessLikeThis')}</span>
            </button>
            <button
              type="button"
              data-testid="reader-share-card-btn"
              className="preference-row settings-link"
              onClick={onOpenShareCard}
            >
              <Share2 aria-hidden="true" /><span>{t('readerShareAsCard')}</span>
            </button>
            {safeArticleHref && (
              <a href={safeArticleHref} target="_blank" rel="noopener noreferrer" className="preference-row settings-link">
                <ExternalLink aria-hidden="true" /><span>{t('readerOpenOriginal')}</span>
              </a>
            )}
          </div>
        </details>
      </div>
    </div>
  );
}

import { Check, Download, ExternalLink, ListPlus } from 'lucide-react';
import React from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import type { getReaderCopy } from '../../lib/i18n/readerCopy';
import { isOfflineStorageSupported } from '../../lib/reader/offlineArticle';
import { splitTextWithHighlights } from '../../lib/reader/readerHighlights';
import type { NewsArticle } from '../../types/news';
import { ArticleImage } from '../home/ArticleImage';
import { ArticleMedia } from './ArticleMedia';

type ReaderCopy = ReturnType<typeof getReaderCopy>;

function renderWithHighlights(text: string, quotes: string[]): React.ReactNode {
  const segments = splitTextWithHighlights(text, quotes);
  if (segments.length <= 1 && !segments[0]?.highlighted) return text;
  return (
    <>
      {segments.map((seg, idx) =>
        seg.highlighted
          ? <mark key={idx} className="reader-highlight-mark">{seg.text}</mark>
          : <React.Fragment key={idx}>{seg.text}</React.Fragment>,
      )}
    </>
  );
}

export function ReaderArticleProse({
  article,
  lead,
  heroImage,
  bodyParagraphs,
  bodyStart,
  headingSet,
  firstProseIndex,
  articleQuotes,
  activeBlockId,
  textSizeClass,
  effectiveSerif,
  newspaperMode,
  twoColumns,
  backgroundPlayback,
  loadingFullText,
  registerBlockNode,
}: {
  article: NewsArticle;
  lead: string;
  heroImage?: string;
  bodyParagraphs: readonly string[];
  bodyStart: number;
  headingSet: ReadonlySet<number>;
  firstProseIndex: number;
  articleQuotes: string[];
  activeBlockId?: string;
  textSizeClass: string;
  effectiveSerif: boolean;
  newspaperMode: boolean;
  twoColumns: boolean;
  backgroundPlayback: boolean;
  loadingFullText: boolean;
  registerBlockNode: (id: string) => (el: HTMLElement | null) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className={`reader-prose mt-6 space-y-5 ${textSizeClass} ${effectiveSerif ? 'font-editorial-serif' : ''}`}>
        {lead && (
          <p ref={registerBlockNode('lead')} className={`reader-speech-para reader-lead ${activeBlockId === 'lead' ? 'reader-speaking-active' : ''}`}>
            {renderWithHighlights(lead, articleQuotes)}
          </p>
        )}
        {heroImage && (
          <ArticleImage
            key={heroImage}
            src={heroImage}
            alt=""
            sourceShortCode={article.sourceShortCode}
            sourceColor={article.sourceColor}
            priority
            className="aspect-video w-full overflow-hidden rounded-2xl"
          />
        )}
        <ArticleMedia key={article.id} article={article} heroImage={heroImage} background={backgroundPlayback} />
        <div className={`space-y-5 ${newspaperMode ? `reader-newspaper-body ${twoColumns ? 'reader-newspaper-columns' : ''}` : ''}`}>
          {bodyParagraphs.map((paragraph, index) => {
            const blockId = `body-${index}`;
            const isSpeakingBlock = activeBlockId === blockId;
            const isHeading = headingSet.has(index + bodyStart);
            const isFirstProse = newspaperMode && !isHeading && index === firstProseIndex;
            return isHeading ? (
              <h2 key={index} ref={registerBlockNode(blockId)} className={`reader-speech-para text-[1.2em] ${isSpeakingBlock ? 'reader-speaking-active' : ''}`}>
                {paragraph}
              </h2>
            ) : (
              <p key={index} ref={registerBlockNode(blockId)} className={`reader-speech-para ${isFirstProse ? 'reader-dropcap' : ''} ${isSpeakingBlock ? 'reader-speaking-active' : ''}`}>
                {renderWithHighlights(paragraph, articleQuotes)}
              </p>
            );
          })}
        </div>
      </div>

      {loadingFullText && (
        <div className="mt-6 space-y-3" role="status">
          <span className="sr-only">{t('readerLoadingText')}</span>
          <div className="image-shimmer h-4 w-full rounded-md" aria-hidden="true" />
          <div className="image-shimmer h-4 w-11/12 rounded-md" aria-hidden="true" />
          <div className="image-shimmer h-4 w-4/5 rounded-md" aria-hidden="true" />
        </div>
      )}
    </>
  );
}

export function ReaderFooterActions({
  article,
  inQueue,
  offlineSaved,
  offlineBusy,
  loadingFullText,
  effectiveAllowFullText,
  fullTextUnavailable,
  safeArticleHref,
  offlineStatus,
  speechError,
  copy,
  onToggleQueue,
  onSaveOffline,
  onDisableFullText,
}: {
  article: NewsArticle;
  inQueue: boolean;
  offlineSaved: boolean;
  offlineBusy: boolean;
  loadingFullText: boolean;
  effectiveAllowFullText: boolean;
  fullTextUnavailable: boolean;
  safeArticleHref: string | undefined;
  offlineStatus: string;
  speechError: boolean;
  copy: ReaderCopy;
  onToggleQueue: (article: NewsArticle) => void;
  onSaveOffline: () => void;
  onDisableFullText?: (sourceId: string) => void;
}) {
  const { t } = useI18n();
  return (
    <footer className="mt-8 space-y-3 border-t border-[var(--line)] pt-5 pb-20">
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" className="choice-pill inline-flex items-center gap-2" aria-pressed={inQueue} onClick={() => onToggleQueue(article)}>
          {inQueue ? <Check size={15} aria-hidden="true" /> : <ListPlus size={15} aria-hidden="true" />}
          {inQueue ? t('readerQueueAdded') : t('readerQueueAdd')}
        </button>
        {isOfflineStorageSupported() && !article.linkIsFeed && (
          <button
            type="button"
            className="choice-pill inline-flex items-center gap-2"
            disabled={offlineBusy || loadingFullText}
            onClick={onSaveOffline}
          >
            <Download size={15} aria-hidden="true" />
            {offlineSaved ? t('readerRemoveOffline') : t('readerSaveOffline')}
          </button>
        )}
        {effectiveAllowFullText && onDisableFullText && article.sourceId && (
          <button type="button" className="choice-pill inline-flex items-center gap-2" onClick={() => onDisableFullText(article.sourceId)}>
            {copy.fullTextOptInDisable}
          </button>
        )}
        {fullTextUnavailable && safeArticleHref && (
          <a href={safeArticleHref} target="_blank" rel="noopener noreferrer" className="choice-pill inline-flex items-center gap-2">
            <ExternalLink size={15} aria-hidden="true" />{t('readerContinueAtSource')}
          </a>
        )}
      </div>
      {offlineStatus && <p className="text-sm text-[var(--muted)]" role="status">{offlineStatus}</p>}
      {speechError && <p role="status" className="text-sm text-[var(--muted)]">{copy.speechError}</p>}
    </footer>
  );
}

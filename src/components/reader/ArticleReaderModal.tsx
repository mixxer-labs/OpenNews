import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSpeechEngine, type SpeechStep } from '../../hooks/useSpeechEngine';
import { classifyArticleType } from '../../lib/ai/localEditorialAI';
import { findRelatedMediaForArticle, type RelatedMediaLink } from '../../lib/audio/relatedMedia';
import { findRelatedStories } from '../../lib/search/relatedStories';
import { TYPE_LABEL_KEY } from '../../lib/i18n/articleLabels';
import { useI18n } from '../../lib/i18n/i18n';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import { shareArticle } from '../../lib/platform/shareArticle';
import type { ShareCardInput } from '../../lib/platform/shareCard';
import { safeHref } from '../../lib/reader/contentIdentity';
import { buildSpeechBlocks, selectFreeAlternatives, type ArticleHighlight } from '../../lib/reader/readerExtras';
import type { BookmarkCollectionsState } from '../../lib/storage/bookmarkCollections';
import type { TextScale } from '../../lib/storage/preferences';
import { computeReadingProgress } from '../../lib/ui/pullPhysics';
import { trackNavigationScroll } from '../../lib/ui/scrollNavigation';
import type {
  AIProviderConfig,
  AppLanguage,
  NewsArticle,
  NewsSource,
  ReaderFontFamily,
  ThemeMode,
  TTSProviderConfig,
} from '../../types/news';
import { ReaderArticleProse, ReaderFooterActions } from './ReaderArticleBody';
import { ReaderBookmarkOrganize } from './ReaderBookmarkOrganize';
import { ReaderBottomDock, ReaderQuoteToast } from './ReaderBottomDock';
import { ReaderChapterBar } from './ReaderChapterBar';
import { ReaderFeedNav } from './ReaderFeedNav';
import { ReaderHeader } from './ReaderHeader';
import { ReaderPaywallNotice } from './ReaderPaywallNotice';
import { ReaderPerspectivesStrip } from './ReaderPerspectivesStrip';
import { ReaderRelatedMedia } from './ReaderRelatedMedia';
import { ReaderSummaryDialog } from './ReaderSummaryDialog';
import { ReaderToolbar } from './ReaderToolbar';
import { useArticleLoader } from './useArticleLoader';
import { useReaderKeyboard } from './useReaderKeyboard';
import { useReaderModalEffects } from './useReaderModalEffects';
import { useReaderSummary } from './useReaderSummary';

const RELATED_STORIES_HEADINGS: Record<AppLanguage, string> = {
  de: 'Mehr wie das',
  en: 'More like this',
  fr: 'Articles similaires',
  es: 'Más como esto',
  it: 'Notizie simili',
  pt: 'Mais como isto',
};

const LazyShareCardModal = React.lazy(() =>
  import('./ShareCardModal').then(module => ({ default: module.ShareCardModal })),
);

const SPEECH_RATES = [0.85, 1, 1.15, 1.35, 1.5] as const;
const SLEEP_OPTIONS = [0, 5, 15, 30] as const;

interface ArticleReaderModalProps {
  article: NewsArticle;
  allArticles: NewsArticle[];
  perspectiveArticles: NewsArticle[];
  sourceLanguage?: AppLanguage;
  translate: boolean;
  backgroundPlayback: boolean;
  reducedMotion: boolean;
  isBookmarked: boolean;
  isLiked: boolean;
  isDisliked: boolean;
  isRead?: boolean;
  inQueue: boolean;
  nextQueuedArticle?: NewsArticle;
  highlights: ArticleHighlight[];
  aiConfig: AIProviderConfig;
  ttsConfig: TTSProviderConfig;
  textScale: TextScale;
  fontFamily: ReaderFontFamily;
  theme: ThemeMode;
  newspaperMode: boolean;
  onTextScale: (value: TextScale) => void;
  onFontFamily: (value: ReaderFontFamily) => void;
  onTheme: (value: ThemeMode) => void;
  onNewspaperMode: (value: boolean) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleLike: (article: NewsArticle) => void;
  onToggleDislike: (article: NewsArticle) => void;
  onToggleRead?: (article: NewsArticle) => void;
  onToggleQueue: (article: NewsArticle) => void;
  onAddHighlight: (article: NewsArticle, quote: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onPlayRelatedAudio: (link: RelatedMediaLink) => void;
  onOpenRelatedClip?: (link: RelatedMediaLink) => void;
  onRecordReadingDuration: (article: NewsArticle, seconds: number) => void;
  onOpenAISettings: () => void;
  onBeforeSpeak?: () => void;
  stopSpeechSignal?: number;
  showSummary: boolean;
  onOpenSummary: () => void;
  onClose: () => void;
  initialReadingRatio?: number;
  onSaveReadingProgress?: (articleId: string, ratio: number) => void;
  previousArticle?: NewsArticle;
  nextArticle?: NewsArticle;
  articlePosition?: { current: number; total: number };
  onSearchTopic?: () => void;
  allowFullText?: boolean;
  onEnableFullText?: (sourceId: string) => void;
  onDisableFullText?: (sourceId: string) => void;
  onOfflineChange?: () => void;
  bookmarkCollections?: BookmarkCollectionsState;
  onSetBookmarkFolder?: (articleId: string, folderId: string | undefined) => void;
  onAddBookmarkTag?: (articleId: string, tag: string) => void;
  onRemoveBookmarkTag?: (articleId: string, tag: string) => void;
  sources?: NewsSource[];
  isSourceSubscribed?: boolean;
  onToggleSubscribeSource?: (sourceId: string) => void;
}

export const ArticleReaderModal: React.FC<ArticleReaderModalProps> = ({
  article,
  allArticles,
  perspectiveArticles,
  sourceLanguage,
  translate,
  backgroundPlayback,
  reducedMotion,
  isBookmarked,
  isLiked,
  isDisliked,
  isRead = true,
  inQueue,
  nextQueuedArticle,
  highlights,
  aiConfig,
  ttsConfig,
  textScale,
  fontFamily,
  theme,
  newspaperMode,
  onTextScale,
  onFontFamily,
  onTheme,
  onNewspaperMode,
  onToggleBookmark,
  onToggleLike,
  onToggleDislike,
  onToggleRead,
  onToggleQueue,
  onAddHighlight,
  onOpenArticle,
  onPlayRelatedAudio,
  onOpenRelatedClip,
  onRecordReadingDuration,
  onOpenAISettings,
  onBeforeSpeak,
  stopSpeechSignal = 0,
  showSummary,
  onOpenSummary,
  onClose,
  initialReadingRatio,
  onSaveReadingProgress,
  previousArticle,
  nextArticle,
  articlePosition,
  onSearchTopic,
  allowFullText = false,
  onEnableFullText,
  onDisableFullText,
  onOfflineChange,
  bookmarkCollections,
  onSetBookmarkFolder,
  onAddBookmarkTag,
  onRemoveBookmarkTag,
  sources = [],
  isSourceSubscribed,
  onToggleSubscribeSource,
}) => {
  const { lang, locale, t, categoryLabel } = useI18n();
  const copy = getReaderCopy(lang);
  const [readerPaper, setReaderPaper] = useState<'default' | 'sepia' | 'oled'>(() => {
    try {
      const saved = localStorage.getItem('opennews_reader_paper');
      return saved === 'sepia' || saved === 'oled' ? saved : 'default';
    } catch {
      return 'default';
    }
  });
  const handleReaderPaper = useCallback((next: 'default' | 'sepia' | 'oled') => {
    setReaderPaper(next);
    try {
      localStorage.setItem('opennews_reader_paper', next);
    } catch {
      // Ignore storage restrictions
    }
  }, []);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const typographyRef = useRef<HTMLDivElement>(null);
  const summaryDialog = useRef<HTMLDialogElement>(null);
  const summaryButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const bookmarkOrganizeButton = useRef<HTMLButtonElement>(null);
  const shareCardOpenerRef = useRef<HTMLElement | null>(null);
  const readerRootRef = useRef<HTMLDivElement>(null);
  const blockNodesRef = useRef<Map<string, HTMLElement>>(new Map());

  const [trackActionsScroll] = useState(() => trackNavigationScroll(0));
  const [actionsHidden, setActionsHidden] = useState(false);
  const [compactHeader, setCompactHeader] = useState(false);
  const [showTypography, setShowTypography] = useState(false);
  const [twoColumns, setTwoColumns] = useState(true);
  const [bookmarkOrganizeOpen, setBookmarkOrganizeOpen] = useState(false);
  const [shareCardInput, setShareCardInput] = useState<ShareCardInput | null>(null);
  const [selectedQuote, setSelectedQuote] = useState('');
  const [quoteToast, setQuoteToast] = useState('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);

  const quoteTimerRef = useRef<number | undefined>(undefined);
  const shareTimerRef = useRef<number | undefined>(undefined);
  const closeTimerRef = useRef<number | undefined>(undefined);
  const refreshLocalFallbackRef = useRef<(paragraphs: string[]) => void>(() => {});

  useEffect(() => () => {
    window.clearTimeout(quoteTimerRef.current);
    window.clearTimeout(shareTimerRef.current);
    window.clearTimeout(closeTimerRef.current);
  }, []);

  const loader = useArticleLoader({
    article,
    translate,
    allowFullText,
    reducedMotion,
    initialReadingRatio,
    isBookmarked,
    copy,
    scrollContainerRef,
    onToggleBookmark,
    onOfflineChange,
    onSaveReadingProgress,
    onFullTextParagraphs: p => refreshLocalFallbackRef.current(p),
  });

  const summaryState = useReaderSummary({
    article,
    allArticles,
    originalParagraphs: loader.originalParagraphs,
    aiConfig,
    sourceLanguage,
    lang,
    showSummary,
    loadingFullText: loader.loadingFullText,
    fallbackErrorLabel: t('retry'),
    onOpenAISettings,
  });
  refreshLocalFallbackRef.current = summaryState.refreshLocalFallback;

  const hasLeadMetaLine = /^(?:Stand:\s*\d{1,2}[./]\d{1,2}[./]\d{2,4}\b|Online seit\b|\d{1,2}\.\d{1,2}\.\d{2,4}(?:[\s,-]+\d{1,2}[:.]\d{2})?)/i.test(loader.paragraphs[0] ?? '');
  const firstTextIndex = hasLeadMetaLine ? 1 : 0;
  const leadIsHeading = loader.headingIndexes.includes(firstTextIndex);
  const rawLead = (leadIsHeading ? loader.summary : loader.paragraphs[firstTextIndex]) || loader.summary;
  const lead = /^(?:none|null|undefined|n\/a)$/i.test(rawLead.trim()) ? '' : rawLead;
  const bodyStart = firstTextIndex + (leadIsHeading ? 0 : 1);
  const bodyParagraphs = useMemo(() => {
    const normText = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const leadNorm = normText(lead);
    const titleNorm = normText(loader.title);
    return loader.paragraphs.slice(bodyStart).filter((paragraph, idx) => {
      const pNorm = normText(paragraph);
      if (!pNorm || /^(?:none|null|undefined|n\/a)$/i.test(paragraph.trim())) return false;
      if (idx === 0 && leadNorm && (pNorm === leadNorm || (leadNorm.length >= 24 && pNorm.startsWith(leadNorm)))) return false;
      if (idx <= 1 && titleNorm.length >= 16 && pNorm.includes(titleNorm) && pNorm.length <= titleNorm.length * 1.9) return false;
      return true;
    });
  }, [loader.paragraphs, bodyStart, lead, loader.title]);

  const speechBlocks = useMemo(() => buildSpeechBlocks(loader.title, lead, bodyParagraphs), [loader.title, lead, bodyParagraphs]);
  const speechBlocksRef = useRef<readonly SpeechStep[]>(speechBlocks);
  speechBlocksRef.current = speechBlocks;

  const speech = useSpeechEngine({
    channel: 'reader-tts',
    stepsRef: speechBlocksRef,
    aiConfig,
    ttsConfig,
    scenario: newspaperMode ? 'focus' : 'article',
    lang,
    locale,
    rates: SPEECH_RATES,
    initialRateIndex: 1,
    stopSignal: stopSpeechSignal,
    useNativeAndroidSpeech: true,
    sleepOptions: SLEEP_OPTIONS,
    onBeforeSpeak,
    onStepStart: step => {
      if (!step.id) return;
      blockNodesRef.current.get(step.id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    },
    messages: { loading: t('ttsLoadingAudio'), fallback: t('ttsFallbackHint'), retry: copy.speechError },
  });

  const relatedMedia = useMemo(() => findRelatedMediaForArticle(article, allArticles, 3), [article, allArticles]);
  const relatedStoriesHeading = RELATED_STORIES_HEADINGS[lang] ?? RELATED_STORIES_HEADINGS.de;
  const articleQuotes = useMemo(() => highlights.filter(h => h.articleId === article.id).map(h => h.quote), [highlights, article.id]);

  const requestClose = useCallback(() => {
    if (isClosing) return;
    if (reducedMotion) { onClose(); return; }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 200);
  }, [isClosing, reducedMotion, onClose]);

  const closeShareCard = useCallback(() => {
    setShareCardInput(null);
    const target = shareCardOpenerRef.current;
    shareCardOpenerRef.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  }, []);

  useReaderModalEffects({
    article,
    showSummary,
    shareCardOpen: Boolean(shareCardInput),
    showTypography,
    bookmarkOrganizeOpen,
    readerRootRef,
    articleRef,
    typographyRef,
    menuRef: menu,
    backButtonRef: backButton,
    bookmarkOrganizeButtonRef: bookmarkOrganizeButton,
    summaryDialogRef: summaryDialog,
    summaryButtonRef: summaryButton,
    onRecordReadingDuration,
    onSelectedQuoteChange: setSelectedQuote,
    onSetShowTypography: setShowTypography,
    onSetBookmarkOrganizeOpen: setBookmarkOrganizeOpen,
    onRequestClose: requestClose,
    onCloseShareCard: closeShareCard,
  });

  useReaderKeyboard({
    showSummary, shareCardOpen: Boolean(shareCardInput), showTypography, setShowTypography, previousArticle, nextArticle,
    article, newspaperMode, onOpenArticle, onToggleBookmark, onToggleQueue, onNewspaperMode,
  });

  const handleSaveQuote = () => {
    if (!selectedQuote) return;
    onAddHighlight(article, selectedQuote);
    window.getSelection()?.removeAllRanges();
    setSelectedQuote('');
    setQuoteToast(t('readerHighlightSaved'));
    window.clearTimeout(quoteTimerRef.current);
    quoteTimerRef.current = window.setTimeout(() => setQuoteToast(''), 2200);
  };

  const handleShare = async () => {
    try {
      if (!await shareArticle(article)) return;
      window.clearTimeout(shareTimerRef.current);
      setShareFeedback(t('linkCopied'));
      shareTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2200);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      window.clearTimeout(shareTimerRef.current);
      setShareFeedback(t('shareUnavailable'));
      shareTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2200);
    }
  };

  const registerBlockNode = (id: string) => (el: HTMLElement | null) => {
    if (el) blockNodesRef.current.set(id, el);
    else blockNodesRef.current.delete(id);
  };

  const textSizeClass = textScale === 'large' ? 'text-[19px] leading-[1.82]' : textScale === 'small' ? 'text-[15px] leading-[1.68]' : 'text-[16.5px] leading-[1.76]';
  const readingMinutes = useMemo(() => Math.max(1, Math.ceil((loader.paragraphs.join(' ').match(/\S+/g)?.length ?? 0) / 220)), [loader.paragraphs]);
  const effectiveSerif = newspaperMode || fontFamily === 'serif';
  const activeBlockId = speech.activeIndex >= 0 ? speechBlocks[speech.activeIndex]?.id : undefined;
  const articleType = useMemo(() => classifyArticleType(article), [article]);
  const typeKey = TYPE_LABEL_KEY[articleType];
  const kicker = typeKey ? `${t(typeKey)} · ${categoryLabel(article.category)}` : categoryLabel(article.category);
  const safeArticleHref = useMemo(() => safeHref(article.link), [article.link]);
  const headingSet = useMemo(() => new Set(loader.headingIndexes), [loader.headingIndexes]);
  const headingItems = useMemo(
    () => bodyParagraphs.map((text, index) => ({ blockId: `body-${index}`, text: text.trim(), isHeading: headingSet.has(index + bodyStart) }))
      .filter(item => item.isHeading && item.text.length >= 4),
    [bodyParagraphs, headingSet, bodyStart],
  );
  const freeAlternatives = useMemo(() => selectFreeAlternatives(article, perspectiveArticles, 3), [article, perspectiveArticles]);
  const showingNoticeAlternatives = Boolean(
    !loader.offlineSaved
    && !loader.loadingFullText
    && freeAlternatives.length > 0
    && (loader.likelyPaywalled || loader.blockedWall || !loader.effectiveAllowFullText || loader.publisherOptOut || loader.fullTextUnavailable),
  );
  const shownAlternativeIds = useMemo(
    () => new Set(showingNoticeAlternatives ? freeAlternatives.map(alt => alt.id) : []),
    [showingNoticeAlternatives, freeAlternatives],
  );
  const dedupedPerspectiveArticles = useMemo(
    () => (shownAlternativeIds.size > 0
      ? perspectiveArticles.filter(p => !shownAlternativeIds.has(p.id))
      : perspectiveArticles),
    [perspectiveArticles, shownAlternativeIds],
  );
  const relatedStories = useMemo(() => {
    const excludedIds = new Set<string>([
      ...shownAlternativeIds,
      ...dedupedPerspectiveArticles.map(p => p.id),
    ]);
    return findRelatedStories(article, allArticles, 8)
      .filter(({ article: rel }) => !excludedIds.has(rel.id))
      .slice(0, 4);
  }, [article, allArticles, shownAlternativeIds, dedupedPerspectiveArticles]);
  const firstProseIndex = useMemo(
    () => (newspaperMode ? bodyParagraphs.findIndex((p, i) => !headingSet.has(i + bodyStart) && p.trim().length >= 110 && /^\p{L}/u.test(p.trim())) : -1),
    [newspaperMode, bodyParagraphs, headingSet, bodyStart],
  );

  return (
    <div ref={readerRootRef} role="dialog" aria-modal="true" aria-label={copy.readArticleAria(loader.title)}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div aria-hidden="true" onClick={requestClose}
        className={`absolute inset-0 bg-black/60 backdrop-blur-[2px] ${reducedMotion ? '' : isClosing ? 'reader-backdrop-exit' : 'reader-backdrop-enter'}`} />
      <div onClick={event => event.stopPropagation()}
        data-reader-paper={readerPaper !== 'default' ? readerPaper : undefined}
        className={`relative flex h-[100dvh] sm:h-[92vh] w-full flex-col overflow-hidden rounded-none sm:rounded-[30px] reader-surface shadow-2xl ring-1 ring-black/10 dark:ring-white/12 ${
          reducedMotion ? '' : isClosing ? 'reader-sheet-exit' : 'reader-sheet-enter'
        } ${newspaperMode && twoColumns ? 'max-w-5xl' : 'max-w-3xl'}`}>
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overscroll-y-contain scroll-smooth"
          onScroll={event => {
            const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
            setActionsHidden(trackActionsScroll(scrollTop, scrollHeight - clientHeight));
            const nextCompact = scrollTop > 120;
            if (nextCompact !== compactHeader) setCompactHeader(nextCompact);
            const progress = computeReadingProgress(scrollTop, scrollHeight, clientHeight);
            if (progressBarRef.current) progressBarRef.current.style.transform = `scaleX(${progress})`;
            loader.scheduleProgressSave(progress);
          }}>
          <ReaderToolbar backButtonRef={backButton} typographyRef={typographyRef} progressBarRef={progressBarRef}
            title={loader.title} compactHeader={compactHeader} newspaperMode={newspaperMode} showTypography={showTypography}
            theme={theme} fontFamily={fontFamily} textScale={textScale} twoColumns={twoColumns}
            readerPaper={readerPaper} onReaderPaper={handleReaderPaper} copy={copy}
            onClose={requestClose} onNewspaperMode={onNewspaperMode} onToggleTypography={() => setShowTypography(o => !o)}
            onTheme={onTheme} onFontFamily={onFontFamily} onTextScale={onTextScale} onToggleTwoColumns={() => setTwoColumns(v => !v)} />

          <article ref={articleRef} data-audio-active={speech.state !== 'idle' || undefined}
            className={`reader-body mx-auto px-5 pt-6 sm:px-8 ${newspaperMode ? `reader-newspaper ${twoColumns ? 'max-w-[58rem]' : 'max-w-[44rem]'}` : 'max-w-[44rem]'}`}>
            <ReaderHeader article={article} title={loader.title} kicker={kicker} newspaperMode={newspaperMode}
              effectiveSerif={effectiveSerif} readingMinutes={readingMinutes} offlineSaved={loader.offlineSaved}
              activeBlockId={activeBlockId} registerBlockNode={registerBlockNode} translate={translate}
              translationError={loader.translationError} hasTranslation={loader.translation?.source === loader.originalParagraphs}
              showOriginal={loader.showOriginal} onToggleOriginal={() => loader.setShowOriginal(c => !c)}
              resumeBannerPct={loader.resumeBannerPct}
              onBackToTop={() => { scrollContainerRef.current?.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' }); loader.setResumeBannerPct(null); }}
              onDismissResumeBanner={() => loader.setResumeBannerPct(null)}
              perspectiveCount={new Set([article.sourceId, ...perspectiveArticles.map(a => a.sourceId)]).size}
              onJumpToPerspectives={() => {
                scrollContainerRef.current?.querySelector('#reader-perspectives')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
              }}
              isSourceSubscribed={isSourceSubscribed} onToggleSubscribeSource={onToggleSubscribeSource} copy={copy} />

            {isBookmarked && bookmarkCollections && (onSetBookmarkFolder || onAddBookmarkTag) && (
              <ReaderBookmarkOrganize articleId={article.id} bookmarkCollections={bookmarkCollections} open={bookmarkOrganizeOpen}
                buttonRef={bookmarkOrganizeButton} onToggleOpen={() => setBookmarkOrganizeOpen(prev => !prev)}
                onSetBookmarkFolder={onSetBookmarkFolder} onAddBookmarkTag={onAddBookmarkTag} onRemoveBookmarkTag={onRemoveBookmarkTag} />
            )}

            <ReaderChapterBar items={headingItems} label={copy.chaptersLabel(headingItems.length)}
              onJumpTo={blockId => blockNodesRef.current.get(blockId)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })} />

            <ReaderArticleProse article={article} lead={lead} heroImage={loader.heroImage} bodyParagraphs={bodyParagraphs}
              bodyStart={bodyStart} headingSet={headingSet} firstProseIndex={firstProseIndex} articleQuotes={articleQuotes}
              activeBlockId={activeBlockId} textSizeClass={textSizeClass} effectiveSerif={effectiveSerif}
              newspaperMode={newspaperMode} twoColumns={twoColumns} backgroundPlayback={backgroundPlayback}
              loadingFullText={loader.loadingFullText} registerBlockNode={registerBlockNode} />

            <ReaderPaywallNotice allowFullText={loader.effectiveAllowFullText} offlineSaved={loader.offlineSaved}
              loadingFullText={loader.loadingFullText} likelyPaywalled={loader.likelyPaywalled}
              publisherOptOut={loader.publisherOptOut} blockedWall={loader.blockedWall}
              fullTextUnavailable={loader.fullTextUnavailable} sourceId={article.sourceId} safeArticleHref={safeArticleHref}
              freeAlternatives={freeAlternatives} copy={copy} onEnableFullText={onEnableFullText}
              onOpenArticle={onOpenArticle} onSearchTopic={onSearchTopic} />

            <ReaderPerspectivesStrip currentArticle={article} perspectiveArticles={dedupedPerspectiveArticles} sources={sources}
              hasBYOKKey={false} onOpenArticle={onOpenArticle} onOpenAISummary={onOpenSummary} />

            <ReaderRelatedMedia relatedMedia={relatedMedia} backgroundPlayback={backgroundPlayback}
              onPlayRelatedAudio={onPlayRelatedAudio} onOpenRelatedClip={onOpenRelatedClip}
              onRecordReadingDuration={onRecordReadingDuration} />

            {relatedStories.length > 0 && (
              <section
                data-testid="reader-related-stories"
                aria-label={relatedStoriesHeading}
                className="mt-6 space-y-2 border-t border-[var(--line)] pt-4"
              >
                <h2 className="text-sm font-bold text-[var(--ink)]">{relatedStoriesHeading}</h2>
                <ul className="space-y-1.5">
                  {relatedStories.map(({ article: rel }) => (
                    <li key={rel.id}>
                      <button
                        type="button"
                        onClick={() => onOpenArticle(rel)}
                        className="flex min-h-[44px] w-full flex-col justify-center rounded-xl border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-left hover:border-[var(--accent)]/40"
                      >
                        <span className="text-[11px] font-semibold text-[var(--ink-soft)]">{rel.sourceName}</span>
                        <span className="text-xs font-semibold text-[var(--ink)] leading-snug">{rel.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <ReaderFeedNav nextQueuedArticle={nextQueuedArticle} previousArticle={previousArticle} nextArticle={nextArticle}
              articlePosition={articlePosition} copy={copy} onOpenArticle={onOpenArticle} />

            <ReaderFooterActions article={article} inQueue={inQueue} offlineSaved={loader.offlineSaved}
              offlineBusy={loader.offlineBusy} loadingFullText={loader.loadingFullText}
              effectiveAllowFullText={loader.effectiveAllowFullText} fullTextUnavailable={loader.fullTextUnavailable}
              safeArticleHref={safeArticleHref} offlineStatus={loader.offlineStatus} speechError={Boolean(speech.error)}
              copy={copy} onToggleQueue={onToggleQueue} onSaveOffline={() => void loader.saveOffline()}
              onDisableFullText={onDisableFullText} />
          </article>
        </div>

        <ReaderQuoteToast selectedQuote={selectedQuote} quoteToast={quoteToast} onSaveQuote={handleSaveQuote}
          onQuoteAsCard={() => {
            const quoteText = selectedQuote;
            window.getSelection()?.removeAllRanges();
            setSelectedQuote('');
            setShareCardInput({
              quote: quoteText, title: loader.title, sourceName: article.sourceName, categoryLabel: categoryLabel(article.category),
              publishedLabel: article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(locale) : undefined,
            });
          }} />

        <ReaderBottomDock article={article} speechState={speech.state} speechLoading={speech.loading}
          speechActiveIndex={speech.activeIndex} speechTotalBlocks={speechBlocks.length} speechStatus={speech.status}
          speechRate={speech.rate} sleepMinutes={speech.sleepMinutes} canSpeak={speech.canSpeak} isLiked={isLiked}
          isBookmarked={isBookmarked} inQueue={inQueue} isRead={isRead} isDisliked={isDisliked}
          safeArticleHref={safeArticleHref} shareFeedback={shareFeedback} actionsHidden={actionsHidden}
          showSummary={showSummary} summaryButtonRef={summaryButton} menuRef={menu} onOpenSummary={onOpenSummary}
          onSpeechPrev={() => speech.speakFromIndex(Math.max(0, speech.activeIndex - 1))}
          onSpeechTogglePause={() => void speech.togglePause()}
          onSpeechNext={() => speech.speakFromIndex(Math.min(speechBlocks.length - 1, speech.activeIndex + 1))}
          onSpeechCycleRate={speech.cycleRate} onSpeechCycleSleep={speech.cycleSleepTimer}
          onSpeechStop={speech.stop} onSpeechStart={() => speech.speakFromIndex(0)}
          onToggleLike={onToggleLike} onToggleBookmark={onToggleBookmark} onShare={() => void handleShare()}
          onToggleQueue={onToggleQueue} onToggleRead={onToggleRead} onToggleDislike={onToggleDislike}
          onOpenShareCard={() => {
            shareCardOpenerRef.current = menu.current?.querySelector<HTMLElement>('summary') ?? null;
            if (menu.current) menu.current.open = false;
            setShareCardInput({
              title: loader.title, summary: loader.summary, sourceName: article.sourceName,
              categoryLabel: categoryLabel(article.category),
              publishedLabel: article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(locale) : undefined,
            });
          }} />
      </div>

      <ReaderSummaryDialog dialogRef={summaryDialog} article={article} originalParagraphs={loader.originalParagraphs}
        perspectiveArticles={perspectiveArticles} aiConfig={aiConfig} aiLoading={summaryState.aiLoading}
        aiResult={summaryState.aiResult} aiError={summaryState.aiError} hasBYOKKey={summaryState.hasBYOKKey}
        deviceSummary={summaryState.deviceSummary} style={summaryState.style} showSummary={showSummary}
        priorCoverage={summaryState.priorCoverage} contextBullets={summaryState.contextBullets}
        contextLoading={summaryState.contextLoading} contextError={summaryState.contextError}
        loadingFullText={loader.loadingFullText} copy={copy} onChangeStyle={summaryState.handleChangeStyle}
        onRunBYOK={summaryState.handleRunBYOK} onOpenAISettings={onOpenAISettings}
        onLoadContext={() => void summaryState.handleLoadContext()} onOpenArticle={onOpenArticle} onClose={onClose} />

      {shareCardInput && (
        <React.Suspense fallback={null}>
          <LazyShareCardModal input={shareCardInput} initialTheme={theme === 'dark' ? 'dark' : 'light'} onClose={closeShareCard} />
        </React.Suspense>
      )}
    </div>
  );
};

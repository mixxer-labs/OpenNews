import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeArticleLocal, createArticleContext } from '../../lib/ai/aiClient';
import { resolveSummaryStyle } from '../../lib/ai/summaryStyles';
import { findPriorCoverage } from '../../lib/audio/relatedMedia';
import { generateLocalExtractiveSummary } from '../../lib/search/personalization';
import type { AIProviderConfig, AISummaryResult, AppLanguage, NewsArticle } from '../../types/news';

export function useReaderSummary({
  article,
  allArticles,
  originalParagraphs,
  aiConfig,
  sourceLanguage,
  lang,
  showSummary,
  loadingFullText,
  fallbackErrorLabel,
}: {
  article: NewsArticle;
  allArticles: NewsArticle[];
  originalParagraphs: string[];
  aiConfig: AIProviderConfig;
  sourceLanguage?: AppLanguage;
  lang: AppLanguage;
  showSummary: boolean;
  loadingFullText: boolean;
  fallbackErrorLabel: string;
  onOpenAISettings?: () => void;
}) {
  const [aiResult, setAiResult] = useState<AISummaryResult | null>(() => generateLocalExtractiveSummary(article, lang));
  const [style, setStyle] = useState(() => resolveSummaryStyle(aiConfig.summaryStyle));
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [contextBullets, setContextBullets] = useState<string[] | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState(false);

  const priorCoverage = useMemo(
    () => findPriorCoverage(article, allArticles, 3),
    [article, allArticles],
  );

  const deviceSummary = aiConfig.mode !== 'off';
  const summaryAbortRef = useRef<AbortController | null>(null);
  const summaryRunRef = useRef(0);

  useEffect(() => () => {
    summaryAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    setAiError(null);
    if (aiConfig.autoSummarize && deviceSummary) {
      if (!showSummary || loadingFullText) {
        setAiLoading(false);
        return;
      }
      if (aiResult?.mode === 'ai') return;
      summaryAbortRef.current?.abort();
      const controller = new AbortController();
      summaryAbortRef.current = controller;
      const runId = ++summaryRunRef.current;
      setAiLoading(true);
      analyzeArticleLocal(
        { ...article, paragraphs: originalParagraphs },
        { ...aiConfig, summaryStyle: style },
        sourceLanguage,
        controller.signal,
        lang,
      )
        .then(res => {
          if (!controller.signal.aborted && runId === summaryRunRef.current) setAiResult(res);
        })
        .catch(err => {
          if (!controller.signal.aborted && runId === summaryRunRef.current) {
            setAiError(err instanceof Error ? err.message : fallbackErrorLabel);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted && runId === summaryRunRef.current) setAiLoading(false);
        });
      return () => { controller.abort(); };
    }
  }, [article, aiConfig, deviceSummary, showSummary, loadingFullText, originalParagraphs, sourceLanguage, style, lang, fallbackErrorLabel]);

  const handleRunBYOK = async () => {
    summaryAbortRef.current?.abort();
    const controller = new AbortController();
    summaryAbortRef.current = controller;
    const runId = ++summaryRunRef.current;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await analyzeArticleLocal(
        { ...article, paragraphs: originalParagraphs },
        { ...aiConfig, summaryStyle: style },
        sourceLanguage,
        controller.signal,
        lang,
      );
      if (!controller.signal.aborted && runId === summaryRunRef.current) setAiResult(res);
    } catch (err) {
      if (!controller.signal.aborted && runId === summaryRunRef.current) {
        setAiError(err instanceof Error ? err.message : fallbackErrorLabel);
      }
    } finally {
      if (!controller.signal.aborted && runId === summaryRunRef.current) setAiLoading(false);
    }
  };

  const handleLoadContext = async () => {
    setContextLoading(true);
    setContextError(false);
    try {
      const bullets = await createArticleContext({ ...article, paragraphs: originalParagraphs }, aiConfig, lang);
      setContextBullets(bullets);
    } catch {
      setContextError(true);
    } finally {
      setContextLoading(false);
    }
  };

  const handleChangeStyle = (nextStyle: typeof style) => {
    summaryAbortRef.current?.abort();
    summaryRunRef.current++;
    setAiLoading(false);
    setAiResult(generateLocalExtractiveSummary({ ...article, paragraphs: originalParagraphs }, lang));
    setStyle(nextStyle);
  };

  const refreshLocalFallback = useCallback((nextParagraphs: string[]) => {
    setAiResult(previous => (previous?.mode === 'ai'
      ? previous
      : generateLocalExtractiveSummary({ ...article, paragraphs: nextParagraphs }, lang)));
  }, [article, lang]);

  return {
    aiResult,
    style,
    aiLoading,
    aiError,
    hasBYOKKey: false,
    deviceSummary,
    priorCoverage,
    contextBullets,
    contextLoading,
    contextError,
    handleRunBYOK,
    handleLoadContext,
    handleChangeStyle,
    refreshLocalFallback,
  };
}

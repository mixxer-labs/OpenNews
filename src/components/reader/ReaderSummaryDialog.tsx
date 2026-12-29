import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ChevronDown, History, Loader2, Sparkles, X } from 'lucide-react';
import { explainTermExtractive, type TermExplanationResult } from '../../lib/ai/explainTerm';
import { useI18n } from '../../lib/i18n/i18n';
import type { ReaderCopy } from '../../lib/i18n/readerCopy';
import { getSummaryStyleLabel, resolveSummaryStyle, SUMMARY_STYLES } from '../../lib/ai/summaryStyles';
import { buildAIReportExport, reportAIIssue, type AIReportCategory } from '../../lib/ai/aiFeedback';
import type { AIProviderConfig, AISummaryResult, AppLanguage, NewsArticle, SummaryStyle } from '../../types/news';
import { ArticlePerspectives } from './ArticlePerspectives';
import { ArticleQuestions } from './ArticleQuestions';
import { TranscriptSummary } from './TranscriptSummary';

const SUMMARY_BADGE_COPY: Record<AppLanguage, {
  aiLabel: string;
  reportBtn: string;
  reported: string;
  consentTitle: string;
  consentWords: (words: number) => string;
  consentAllow: string;
  termTitle: string;
  termPlaceholder: string;
  termSubmit: string;
}> = {
  de: {
    aiLabel: 'KI-erstellt',
    reportBtn: 'Ist das falsch? Melden',
    reported: 'Lokal vorgemerkt',
    consentTitle: 'Einwilligung vor dem Senden',
    consentWords: w => `Ca. ${w} Wörter werden an den gewählten Anbieter gesendet.`,
    consentAllow: 'Übertragung erlauben',
    termTitle: 'Begriff erklären (nur aus Artikeltext)',
    termPlaceholder: 'Begriff eingeben…',
    termSubmit: 'Erklären',
  },
  en: {
    aiLabel: 'AI-generated',
    reportBtn: 'Is this wrong? Report',
    reported: 'Saved locally',
    consentTitle: 'Consent required before sending',
    consentWords: w => `Approx. ${w} words will be sent to your chosen provider.`,
    consentAllow: 'Allow transfer',
    termTitle: 'Explain term (from article text only)',
    termPlaceholder: 'Enter a term…',
    termSubmit: 'Explain',
  },
  fr: {
    aiLabel: 'Généré par IA',
    reportBtn: 'Erreur ? Signaler',
    reported: 'Enregistré en local',
    consentTitle: 'Accord requis avant l’envoi',
    consentWords: w => `Env. ${w} mots seront envoyés au fournisseur choisi.`,
    consentAllow: 'Autoriser l’envoi',
    termTitle: 'Expliquer un terme (texte uniquement)',
    termPlaceholder: 'Saisir un terme…',
    termSubmit: 'Expliquer',
  },
  es: {
    aiLabel: 'Generado por IA',
    reportBtn: '¿Error? Avisar',
    reported: 'Guardado en local',
    consentTitle: 'Permiso requerido antes de enviar',
    consentWords: w => `Se enviarán aprox. ${w} palabras al proveedor elegido.`,
    consentAllow: 'Permitir envío',
    termTitle: 'Explicar término (solo del texto)',
    termPlaceholder: 'Escribe un término…',
    termSubmit: 'Explicar',
  },
  it: {
    aiLabel: 'Generato da IA',
    reportBtn: 'Errato? Segnala',
    reported: 'Salvato in locale',
    consentTitle: 'Consenso richiesto prima dell’invio',
    consentWords: w => `Circa ${w} parole verranno inviate al provider scelto.`,
    consentAllow: 'Consenti invio',
    termTitle: 'Spiega termine (solo dal testo)',
    termPlaceholder: 'Inserisci un termine…',
    termSubmit: 'Spiega',
  },
  pt: {
    aiLabel: 'Gerado por IA',
    reportBtn: 'Errado? Assinalar',
    reported: 'Guardado localmente',
    consentTitle: 'Permissão necessária antes de enviar',
    consentWords: w => `Aprox. ${w} palavras serão enviadas ao fornecedor escolhido.`,
    consentAllow: 'Permitir envio',
    termTitle: 'Explicar termo (apenas do texto)',
    termPlaceholder: 'Introduza um termo…',
    termSubmit: 'Explicar',
  },
};

export function ReaderSummaryDialog({
  dialogRef,
  article,
  originalParagraphs,
  perspectiveArticles,
  aiConfig,
  aiLoading,
  aiResult,
  aiError,
  hasBYOKKey,
  deviceSummary,
  style,
  showSummary,
  priorCoverage,
  contextBullets,
  contextLoading,
  contextError,
  loadingFullText,
  copy,
  onChangeStyle,
  onRunBYOK,
  onOpenAISettings,
  onLoadContext,
  onOpenArticle,
  onClose,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  article: NewsArticle;
  originalParagraphs: string[];
  perspectiveArticles: NewsArticle[];
  aiConfig: AIProviderConfig;
  aiLoading: boolean;
  aiResult: AISummaryResult | null;
  aiError: string | null;
  hasBYOKKey: boolean;
  deviceSummary: boolean;
  style: SummaryStyle;
  showSummary: boolean;
  priorCoverage: NewsArticle[];
  contextBullets: string[] | null;
  contextLoading: boolean;
  contextError: boolean;
  loadingFullText: boolean;
  copy: ReaderCopy;
  onChangeStyle: (style: SummaryStyle) => void;
  onRunBYOK: () => void;
  onOpenAISettings: () => void;
  onLoadContext: () => void;
  onOpenArticle: (article: NewsArticle) => void;
  onClose: () => void;
}) {
  const { lang, t, formatRelative } = useI18n();
  const [activeTab, setActiveTab] = useState<'summary' | 'questions'>('summary');
  const [reported, setReported] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<AIReportCategory>('inaccurate');
  const [reportNote, setReportNote] = useState('');
  const [termQuery, setTermQuery] = useState('');
  const [termResult, setTermResult] = useState<TermExplanationResult | null>(null);
  const badgeCopy = SUMMARY_BADGE_COPY[lang] ?? SUMMARY_BADGE_COPY.de;
  const reportPreview = aiResult && reportOpen
    ? buildAIReportExport({
        articleId: article.id,
        articleSource: article.sourceName,
        feature: 'summary',
        providerLabel: aiResult.providerLabel,
        category: reportCategory,
        note: reportNote,
        bullets: aiResult.bullets,
      })
    : null;
  const isPreviewOnly = Boolean(aiResult && aiResult.mode === 'local' && aiResult.isPreviewOnly);
  const dialogHeading = isPreviewOnly ? copy.summaryPreviewTitle : t('readerSummaryTitle');
  const fullTextJoined = originalParagraphs.join('\n\n') || article.summary;

  const showStylePicker = deviceSummary && Capacitor.getPlatform() !== 'android';
  const showContext = showSummary && (priorCoverage.length > 0 || originalParagraphs.length > 0 || Boolean(article.summary));
  const showPerspectives = showSummary && perspectiveArticles.length >= 2;
  const showTranscript = showSummary && Boolean(article.transcript || article.audioUrl || article.videoUrl || article.youtubeId);
  const hasMoreAiTools = true;

  return (
    <dialog
      ref={dialogRef}
      id="reader-summary"
      className="motion-dialog reader-summary"
      aria-labelledby="reader-summary-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="reader-summary-content space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="reader-summary-title" className="text-base font-bold text-[var(--ink)]">
              {dialogHeading}
            </h2>
          </div>

          <button type="button" autoFocus className="glass-icon" aria-label={t('close')} onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Primary Reader AI entries: Zusammenfassen & Fragen */}
        <div
          data-testid="reader-ai-mode-tabs"
          className="segmented-control"
          style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
        >
          <button
            type="button"
            className="choice-pill"
            aria-pressed={activeTab === 'summary'}
            onClick={() => setActiveTab('summary')}
          >
            {t('readerAiTabSummary')}
          </button>
          <button
            type="button"
            className="choice-pill"
            aria-pressed={activeTab === 'questions'}
            onClick={() => setActiveTab('questions')}
          >
            {t('readerAiTabQuestions')}
          </button>
        </div>

        {activeTab === 'summary' ? (
          <>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--muted)]">
                  {aiLoading ? t('readerAnalyzing') : aiResult?.providerLabel}
                </span>
                <button
                  type="button"
                  onClick={onRunBYOK}
                  disabled={aiLoading}
                  className="primary-action min-h-[44px] px-4 py-2 text-xs"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {deviceSummary ? t('readerRunDeviceAI') : t('readerRefreshAI')}
                </button>
              </div>
              {!deviceSummary && (
                <p className="rounded-xl bg-[var(--panel-2)] px-3 py-2 text-xs leading-relaxed text-[var(--muted)]">
                  {copy.summaryAiKeyNotice}
                </p>
              )}
            </div>

            {aiError && (
              <div role="status" className="rounded-2xl bg-rose-500/10 p-3 text-xs font-medium text-[var(--danger,#b42318)]">
                {aiError}
              </div>
            )}

            {aiResult && (
              <div className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
                {aiResult.mode === 'ai' && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      data-testid="summary-ai-provenance"
                      className="rounded-full bg-[var(--control)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--muted)]"
                    >
                      {badgeCopy.aiLabel} · {aiResult.providerLabel}
                    </span>
                    <button
                      type="button"
                      data-testid="ai-report-issue"
                      aria-expanded={reportOpen}
                      onClick={() => setReportOpen(prev => !prev)}
                      className="min-h-[36px] text-[11px] font-medium text-[var(--ink-soft)] underline hover:text-[var(--ink)]"
                    >
                      {reported ? badgeCopy.reported : badgeCopy.reportBtn}
                    </button>
                  </div>
                )}
                {reportOpen && reportPreview && (
                  <div
                    data-testid="ai-report-panel"
                    className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] p-3.5 text-xs"
                  >
                    <p className="font-semibold text-[var(--ink)]">
                      {lang === 'en'
                        ? 'Report AI content (nothing is sent automatically)'
                        : 'KI-Inhalt melden (nichts wird automatisch gesendet)'}
                    </p>
                    <label className="flex flex-col gap-1 text-[var(--ink-soft)]">
                      <span>{lang === 'en' ? 'Reason' : 'Grund'}</span>
                      <select
                        data-testid="ai-report-category"
                        className="preference-input min-h-[40px] text-xs"
                        value={reportCategory}
                        onChange={e => setReportCategory(e.target.value as AIReportCategory)}
                      >
                        <option value="inaccurate">{lang === 'en' ? 'Inaccurate or misleading' : 'Ungenau oder irreführend'}</option>
                        <option value="hallucination">{lang === 'en' ? 'Invented fact' : 'Erfundener Fakt'}</option>
                        <option value="injection">{lang === 'en' ? 'Manipulated / prompt injection' : 'Manipuliert / Prompt-Injection'}</option>
                        <option value="offensive">{lang === 'en' ? 'Inappropriate content' : 'Unangemessener Inhalt'}</option>
                        <option value="other">{lang === 'en' ? 'Other' : 'Sonstiges'}</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[var(--ink-soft)]">
                      <span>{lang === 'en' ? 'Optional note' : 'Optionale Notiz'}</span>
                      <textarea
                        data-testid="ai-report-note"
                        rows={2}
                        maxLength={400}
                        className="preference-input text-xs"
                        value={reportNote}
                        onChange={e => setReportNote(e.target.value)}
                      />
                    </label>
                    <pre
                      data-testid="ai-report-preview"
                      className="max-h-28 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--panel)] p-2 text-[11px] text-[var(--ink-soft)]"
                    >
                      {reportPreview.body}
                    </pre>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="ai-report-save-local"
                        className="choice-pill min-h-[40px] px-3 text-xs"
                        onClick={() => {
                          reportAIIssue({
                            articleId: article.id,
                            feature: 'summary',
                            providerLabel: aiResult.providerLabel,
                            category: reportCategory,
                            note: reportNote,
                          });
                          setReported(true);
                          setReportOpen(false);
                        }}
                      >
                        {lang === 'en' ? 'Save locally only' : 'Nur lokal vormerken'}
                      </button>
                      <a
                        href={reportPreview.githubIssueUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="ai-report-github-link"
                        className="primary-action min-h-[40px] inline-flex items-center px-3 text-xs"
                        onClick={() => {
                          reportAIIssue({
                            articleId: article.id,
                            feature: 'summary',
                            providerLabel: aiResult.providerLabel,
                            category: reportCategory,
                            note: reportNote,
                          });
                          setReported(true);
                        }}
                      >
                        {lang === 'en' ? 'Open GitHub report' : 'GitHub-Meldung öffnen'}
                      </a>
                    </div>
                  </div>
                )}
                <ul className="space-y-2.5 pl-4 list-disc marker:text-[var(--accent)]">
                  {aiResult.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                {aiResult.mode === 'local' && (
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {isPreviewOnly ? copy.summaryPreviewNote : copy.summaryLocalNote}
                  </p>
                )}
                {aiResult.mode === 'ai' && (
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {t('readerAiSentNote')}
                  </p>
                )}
              </div>
            )}
          </>
        ) : showSummary ? (
          <ArticleQuestions
            article={{ ...article, paragraphs: originalParagraphs }}
            reports={perspectiveArticles}
            config={aiConfig}
            disabled={loadingFullText}
            isLocalFallback={!hasBYOKKey}
          />
        ) : null}

        {/* Bundled menu for all remaining Reader AI tools */}
        {hasMoreAiTools && (
          <details
            data-testid="reader-more-ai-tools"
            className="rounded-2xl border border-[var(--line)] bg-[var(--panel-2)]/70"
          >
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)] [&::-webkit-details-marker]:hidden">
              <span>{t('readerMoreAiTools')}</span>
              <ChevronDown className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
            </summary>

            <div className="space-y-4 border-t border-[var(--line)] px-3.5 py-3.5">
              {showStylePicker && (
                <label className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{t('readerSummaryStyle')}</span>
                  <select
                    className="preference-input"
                    value={style}
                    disabled={aiLoading}
                    onChange={event => onChangeStyle(resolveSummaryStyle(event.target.value))}
                  >
                    {Object.keys(SUMMARY_STYLES).map(id => (
                      <option key={id} value={id}>{getSummaryStyleLabel(resolveSummaryStyle(id), lang)}</option>
                    ))}
                  </select>
                </label>
              )}

              {showContext && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                    <History size={15} className="text-[var(--accent)]" aria-hidden="true" />
                    <span>{t('readerContextTitle')}</span>
                  </div>

                  <div className="space-y-2">
                    {!contextBullets && (
                      <button
                        type="button"
                        data-testid="reader-context-load"
                        className="choice-pill inline-flex items-center gap-1.5 text-xs"
                        disabled={contextLoading || loadingFullText}
                        onClick={onLoadContext}
                      >
                        {contextLoading && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
                        {t('readerContextLoad')}
                      </button>
                    )}
                    {contextError && <p className="text-xs text-rose-700 dark:text-rose-400">{t('retry')}</p>}
                    {contextBullets && (
                      <ul data-testid="reader-context-bullets" className="space-y-1.5 pl-4 text-sm list-disc marker:text-[var(--accent)]">
                        {contextBullets.map((item, idx) => <li key={idx}>{item}</li>)}
                      </ul>
                    )}
                  </div>

                  {priorCoverage.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[var(--muted)]">{t('readerContextPrior')}</p>
                      <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--panel)] px-3">
                        {priorCoverage.map(prev => (
                          <li key={prev.id}>
                            <button
                              type="button"
                              onClick={() => onOpenArticle(prev)}
                              className="flex min-h-11 w-full flex-col justify-center py-2 text-left hover:text-[var(--accent)]"
                            >
                              <span className="text-[11px] font-medium text-[var(--muted)]">
                                {prev.sourceName} · {formatRelative(prev.publishedAt)}
                              </span>
                              <span className="text-xs font-semibold leading-snug text-[var(--ink)]">
                                {prev.title}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {showPerspectives && (
                <ArticlePerspectives
                  key={perspectiveArticles.map(report => report.id).join(',')}
                  articles={perspectiveArticles}
                  config={aiConfig}
                  hasBYOKKey={hasBYOKKey}
                />
              )}

              <div className="space-y-2 border-t border-[var(--line)] pt-3" data-testid="explain-term-section">
                <p className="text-xs font-bold text-[var(--ink)]">{badgeCopy.termTitle}</p>
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={event => {
                    event.preventDefault();
                    setTermResult(explainTermExtractive(fullTextJoined, termQuery, lang));
                  }}
                >
                  <input
                    type="text"
                    data-testid="explain-term-input"
                    value={termQuery}
                    onChange={e => setTermQuery(e.target.value)}
                    placeholder={badgeCopy.termPlaceholder}
                    className="preference-input min-h-[40px] flex-1 text-xs"
                  />
                  <button
                    type="submit"
                    data-testid="explain-term-submit"
                    disabled={!termQuery.trim()}
                    className="choice-pill min-h-[40px] px-3 text-xs"
                  >
                    {badgeCopy.termSubmit}
                  </button>
                </form>
                {termResult && (
                  <p role="status" data-testid="explain-term-result" className="rounded-xl bg-[var(--panel)] p-2.5 text-xs text-[var(--ink)]">
                    {termResult.found ? termResult.explanation : termResult.notFoundLabel}
                  </p>
                )}
              </div>

              {showTranscript && (
                <TranscriptSummary article={article} config={aiConfig} />
              )}
            </div>
          </details>
        )}
      </div>
    </dialog>
  );
}

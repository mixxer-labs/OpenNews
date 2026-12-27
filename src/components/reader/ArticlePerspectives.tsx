import { useState } from 'react';
import { comparePerspectives } from '../../lib/ai/aiClient';
import { useI18n } from '../../lib/i18n/i18n';
import { getReaderCopy } from '../../lib/i18n/readerCopy';
import type { AIProviderConfig, AppLanguage, NewsArticle } from '../../types/news';

const ZERO_AI_COMPARE_COPY: Record<AppLanguage, { heading: string; note: string }> = {
  de: {
    heading: 'Überschriften & Leads im Vergleich (ohne KI)',
    note: 'Direkte Gegenüberstellung der vorhandenen Quellen ohne Cloud-Übertragung.',
  },
  en: {
    heading: 'Headlines & leads side by side (no AI)',
    note: 'Direct comparison of available sources with no cloud transfer.',
  },
  fr: {
    heading: 'Titres et chapôs comparés (sans IA)',
    note: 'Comparaison directe des sources sans transfert cloud.',
  },
  es: {
    heading: 'Titulares y entradillas comparados (sin IA)',
    note: 'Comparación directa de fuentes sin envío a la nube.',
  },
  it: {
    heading: 'Titoli e sommari a confronto (senza IA)',
    note: 'Confronto diretto delle fonti senza invio al cloud.',
  },
  pt: {
    heading: 'Títulos e resumos comparados (sem IA)',
    note: 'Comparação direta das fontes sem envio para a nuvem.',
  },
};

export function ArticlePerspectives({
  articles,
  config,
  hasBYOKKey = true,
}: {
  articles: NewsArticle[];
  config: AIProviderConfig;
  hasBYOKKey?: boolean;
}) {
  const { lang } = useI18n();
  const copy = getReaderCopy(lang);
  const zeroCopy = ZERO_AI_COMPARE_COPY[lang] ?? ZERO_AI_COMPARE_COPY.de;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [report, setReport] = useState<Awaited<ReturnType<typeof comparePerspectives>>>();

  const compare = async () => {
    setLoading(true);
    setError(false);
    try {
      setReport(await comparePerspectives(articles, config, lang));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2.5 border-t border-[var(--line)] pt-3.5" data-testid="article-perspectives">
      <div className="flex flex-wrap items-center gap-1.5">
        {articles.map(item => (
          <span
            key={item.id}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--panel-2)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)]"
          >
            {item.sourceName}
          </span>
        ))}
      </div>
      {hasBYOKKey ? (
        <>
          <button className="choice-pill" type="button" disabled={loading} onClick={() => void compare()}>
            {loading ? copy.perspectivesLoading : copy.perspectivesCompare}
          </button>
          <p className="text-xs text-[var(--muted)]">
            {copy.perspectivesHint}
          </p>
          <div role="status" className="space-y-2.5 text-sm">
            {error && <p>{copy.perspectivesError}</p>}
            {report && <h3 className="font-semibold">{copy.perspectivesHeading}</h3>}
            {report?.map(({ text, sources }, index) => {
              const labels = sources
                .map(id => articles[id - 1]?.sourceName)
                .filter((name): name is string => Boolean(name));
              return (
                <div key={index} className="space-y-0.5 rounded-xl bg-[var(--panel-2)] p-3">
                  <p className="leading-relaxed">{text}</p>
                  {labels.length > 0 && (
                    <p className="text-xs font-medium text-[var(--muted)]">{labels.join(' · ')}</p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-2" data-testid="perspectives-zero-ai">
          <p className="text-xs font-semibold text-[var(--ink)]">{zeroCopy.heading}</p>
          <p className="text-[11px] text-[var(--muted)]">{zeroCopy.note}</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {articles.map(item => (
              <li key={item.id} className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 text-xs space-y-1">
                <p className="font-bold text-[var(--accent)]">{item.sourceName}</p>
                <p className="font-semibold text-[var(--ink)] leading-snug">{item.title}</p>
                {item.summary && <p className="text-[var(--muted)] leading-relaxed line-clamp-3">{item.summary}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

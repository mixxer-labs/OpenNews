import { useI18n } from '../../lib/i18n/i18n';
import type { AIProviderConfig, AppLanguage, NewsArticle } from '../../types/news';

const ZERO_AI_COMPARE_COPY: Record<AppLanguage, { heading: string; note: string }> = {
  de: {
    heading: 'Überschriften & Leads im Vergleich (ohne KI)',
    note: 'Direkte Gegenüberstellung der vorhandenen Quellen auf deinem Gerät.',
  },
  en: {
    heading: 'Headlines & leads side by side (no AI)',
    note: 'Direct comparison of available sources on your device.',
  },
  fr: {
    heading: 'Titres et chapôs comparés (sans IA)',
    note: 'Comparaison directe des sources sur votre appareil.',
  },
  es: {
    heading: 'Titulares y entradillas comparados (sin IA)',
    note: 'Comparación directa de fuentes en tu dispositivo.',
  },
  it: {
    heading: 'Titoli e sommari a confronto (senza IA)',
    note: 'Confronto diretto delle fonti sul tuo dispositivo.',
  },
  pt: {
    heading: 'Títulos e resumos comparados (sem IA)',
    note: 'Comparação direta das fontes no teu dispositivo.',
  },
};

export function ArticlePerspectives({
  articles,
}: {
  articles: NewsArticle[];
  config?: AIProviderConfig;
  hasBYOKKey?: boolean;
}) {
  const { lang } = useI18n();
  const zeroCopy = ZERO_AI_COMPARE_COPY[lang] ?? ZERO_AI_COMPARE_COPY.de;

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
    </div>
  );
}

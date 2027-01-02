import { BookOpen, ExternalLink, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { AppLanguage, NewsArticle } from '../../types/news';

const PANE_COPY: Record<AppLanguage, { aria: string; fullReader: string; original: string; close: string; hint: string }> = {
  de: { aria: 'Lesespalte', fullReader: 'Im Reader öffnen', original: 'Original öffnen', close: 'Schließen', hint: '↑/↓ oder j/k wechseln · Enter öffnen · Esc schließen' },
  en: { aria: 'Reading pane', fullReader: 'Open in reader', original: 'Open original', close: 'Close', hint: '↑/↓ or j/k navigate · Enter open · Esc close' },
  fr: { aria: 'Volet de lecture', fullReader: 'Ouvrir dans le lecteur', original: 'Ouvrir l’original', close: 'Fermer', hint: '↑/↓ ou j/k naviguer · Entrée ouvrir · Échap fermer' },
  es: { aria: 'Panel de lectura', fullReader: 'Abrir en el lector', original: 'Abrir original', close: 'Cerrar', hint: '↑/↓ o j/k navegar · Intro abrir · Esc cerrar' },
  it: { aria: 'Riquadro di lettura', fullReader: 'Apri nel lettore', original: 'Apri originale', close: 'Chiudi', hint: '↑/↓ o j/k sposta · Invio apri · Esc chiudi' },
  pt: { aria: 'Painel de leitura', fullReader: 'Abrir no leitor', original: 'Abrir original', close: 'Fechar', hint: '↑/↓ ou j/k navegar · Enter abrir · Esc fechar' },
};

export function DesktopReadingPane({
  article,
  onOpenFullReader,
  onClose,
}: {
  article: NewsArticle;
  onOpenFullReader: (article: NewsArticle) => void;
  onClose: () => void;
}) {
  const { lang, formatRelative } = useI18n();
  const copy = PANE_COPY[lang] ?? PANE_COPY.de;
  const bodyParagraphs = article.paragraphs.length > 0
    ? article.paragraphs
    : (article.summary ? [article.summary] : []);

  return (
    <aside
      role="region"
      aria-label={copy.aria}
      data-testid="desktop-reading-pane"
      className="settings-group bounce-in sticky top-[calc(4.75rem+env(safe-area-inset-top))] hidden max-h-[calc(100dvh-6rem)] flex-col overflow-y-auto p-6 lg:flex"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-bold text-[var(--accent)] tabular-nums">
            {article.sourceName} · {formatRelative(article.publishedAt)}
          </p>
          <h2 className="text-xl font-extrabold leading-snug tracking-tight text-[var(--ink)]">
            {article.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.close}
          className="choice-pill grid h-10 w-10 shrink-0 place-items-center rounded-full"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 max-w-[66ch] space-y-3 text-[15px] leading-relaxed text-[var(--ink)]">
        {bodyParagraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
        <button
          type="button"
          onClick={() => onOpenFullReader(article)}
          className="primary-action inline-flex min-h-[44px] items-center gap-2 px-4 text-xs font-semibold"
        >
          <BookOpen size={14} aria-hidden="true" />
          <span>{copy.fullReader}</span>
        </button>
        <a
          href={article.link}
          target="_blank"
          rel="noopener noreferrer"
          className="choice-pill inline-flex min-h-[44px] items-center gap-2 px-4 text-xs font-semibold"
        >
          <ExternalLink size={14} aria-hidden="true" />
          <span>{copy.original}</span>
        </a>
      </div>
      <p className="mt-3 text-[11px] text-[var(--muted)]">{copy.hint}</p>
    </aside>
  );
}

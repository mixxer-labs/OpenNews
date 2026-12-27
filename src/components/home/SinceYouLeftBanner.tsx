import { Check, Sparkles } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { SinceYouLeftResult } from '../../lib/stories/sinceYouLeft';
import type { AppLanguage, NewsArticle } from '../../types/news';

interface SinceCopy {
  title: string;
  hoursAway: (hours: number) => string;
  newReports: (count: number) => string;
  newStory: string;
  dismiss: string;
}

const COPY: Record<AppLanguage, SinceCopy> = {
  de: {
    title: 'Seit du weg warst',
    hoursAway: (h) => `${h} Std.`,
    newReports: (n) => (n === 1 ? '1 neuer Bericht' : `${n} neue Berichte`),
    newStory: 'neu',
    dismiss: 'Als gesehen markieren',
  },
  en: {
    title: 'Since you were away',
    hoursAway: (h) => `${h}h`,
    newReports: (n) => (n === 1 ? '1 new report' : `${n} new reports`),
    newStory: 'new',
    dismiss: 'Mark seen',
  },
  fr: {
    title: 'Depuis votre absence',
    hoursAway: (h) => `${h} h`,
    newReports: (n) => (n === 1 ? '1 nouvel article' : `${n} nouveaux articles`),
    newStory: 'nouveau',
    dismiss: 'Marquer comme lu',
  },
  es: {
    title: 'Desde tu última visita',
    hoursAway: (h) => `${h} h`,
    newReports: (n) => (n === 1 ? '1 nuevo artículo' : `${n} nuevos artículos`),
    newStory: 'nueva',
    dismiss: 'Marcar como visto',
  },
  it: {
    title: 'Da quando eri via',
    hoursAway: (h) => `${h} h`,
    newReports: (n) => (n === 1 ? '1 nuovo articolo' : `${n} nuovi articoli`),
    newStory: 'nuova',
    dismiss: 'Segna come visto',
  },
  pt: {
    title: 'Desde sua última visita',
    hoursAway: (h) => `${h} h`,
    newReports: (n) => (n === 1 ? '1 nova reportagem' : `${n} novas reportagens`),
    newStory: 'nova',
    dismiss: 'Marcar como visto',
  },
};

export function SinceYouLeftBanner({
  summary,
  onOpenArticle,
  onDismiss,
}: {
  summary: SinceYouLeftResult;
  onOpenArticle: (article: NewsArticle) => void;
  onDismiss: () => void;
}) {
  const { lang } = useI18n();
  const copy = COPY[lang] ?? COPY.de;
  const hours = Math.max(8, Math.round(summary.gapMs / 3_600_000));

  return (
    <section
      data-testid="since-you-left-banner"
      aria-label={copy.title}
      className="settings-group space-y-2.5 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent)]">
          <Sparkles size={14} aria-hidden="true" />
          <span>{copy.title}</span>
          <span className="font-normal text-[var(--muted)] tabular-nums">· {copy.hoursAway(hours)}</span>
        </div>
        <button
          type="button"
          data-testid="since-you-left-dismiss"
          onClick={onDismiss}
          className="choice-pill inline-flex min-h-8 items-center gap-1 px-2.5 text-xs font-semibold"
        >
          <Check size={13} aria-hidden="true" />
          <span>{copy.dismiss}</span>
        </button>
      </div>

      <ul className="divide-y divide-[var(--line)]">
        {summary.updates.slice(0, 3).map(update => (
          <li key={update.storyId}>
            <button
              type="button"
              onClick={() => onOpenArticle(update.story.lead)}
              className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
            >
              <span className="min-w-0 truncate">{update.story.lead.title}</span>
              <span className="shrink-0 rounded-full bg-[var(--control)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                {update.isNewStory ? copy.newStory : copy.newReports(update.newReportsCount)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

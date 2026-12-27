import { CheckCircle2, Compass, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { HomeStory } from '../../lib/feeds/newsFeed';
import { useI18n } from '../../lib/i18n/i18n';
import {
  buildEdition,
  type EditionMinutes,
  loadEditionProgress,
  saveEditionProgress,
} from '../../lib/stories/dailyEdition';
import type { AppLanguage, NewsArticle, PersonalizationProfile } from '../../types/news';

interface EditionCopy {
  morning: string;
  evening: string;
  doneTitle: string;
  doneHint: string;
  finishButton: string;
  reopen: string;
  outsideBadge: string;
  progress: (read: number, total: number) => string;
  publishers: (count: number) => string;
  minLabel: (min: number) => string;
}

const EDITION_COPY: Record<AppLanguage, EditionCopy> = {
  de: {
    morning: 'Morgenausgabe',
    evening: 'Abendausgabe',
    doneTitle: 'Fertig für heute',
    doneHint: 'Kein automatisches Nachladen – schau später gern wieder vorbei.',
    finishButton: 'Als fertig markieren',
    reopen: 'Ausgabe öffnen',
    outsideBadge: 'Über den Tellerrand',
    progress: (read, total) => `${read} von ${total} gelesen`,
    publishers: (count) => (count === 1 ? '1 Verlag' : `${count} Verlage`),
    minLabel: (min) => `${min} Min`,
  },
  en: {
    morning: 'Morning edition',
    evening: 'Evening edition',
    doneTitle: 'All caught up',
    doneHint: 'No automatic reload — come back whenever you like.',
    finishButton: 'Mark as finished',
    reopen: 'Open edition',
    outsideBadge: 'Outside your bubble',
    progress: (read, total) => `${read} of ${total} read`,
    publishers: (count) => (count === 1 ? '1 publisher' : `${count} publishers`),
    minLabel: (min) => `${min} min`,
  },
  fr: {
    morning: 'Édition du matin',
    evening: 'Édition du soir',
    doneTitle: 'Terminé pour aujourd’hui',
    doneHint: 'Aucun rechargement automatique.',
    finishButton: 'Marquer comme terminé',
    reopen: 'Rouvrir',
    outsideBadge: 'Hors de vos thèmes',
    progress: (read, total) => `${read} sur ${total} lus`,
    publishers: (count) => (count === 1 ? '1 éditeur' : `${count} éditeurs`),
    minLabel: (min) => `${min} min`,
  },
  es: {
    morning: 'Edición de la mañana',
    evening: 'Edición de la tarde',
    doneTitle: 'Todo al día por hoy',
    doneHint: 'Sin recarga automática.',
    finishButton: 'Marcar como terminada',
    reopen: 'Volver a abrir',
    outsideBadge: 'Fuera de tus temas',
    progress: (read, total) => `${read} de ${total} leídas`,
    publishers: (count) => (count === 1 ? '1 medio' : `${count} medios`),
    minLabel: (min) => `${min} min`,
  },
  it: {
    morning: 'Edizione del mattino',
    evening: 'Edizione della sera',
    doneTitle: 'Finito per oggi',
    doneHint: 'Nessun ricaricamento automatico.',
    finishButton: 'Segna come completata',
    reopen: 'Riapri',
    outsideBadge: 'Fuori dai tuoi temi',
    progress: (read, total) => `${read} di ${total} letti`,
    publishers: (count) => (count === 1 ? '1 editore' : `${count} editori`),
    minLabel: (min) => `${min} min`,
  },
  pt: {
    morning: 'Edição da manhã',
    evening: 'Edição da noite',
    doneTitle: 'Pronto por hoje',
    doneHint: 'Sem recarregamento automático.',
    finishButton: 'Marcar como concluída',
    reopen: 'Reabrir',
    outsideBadge: 'Fora dos seus temas',
    progress: (read, total) => `${read} de ${total} lidas`,
    publishers: (count) => (count === 1 ? '1 editor' : `${count} editores`),
    minLabel: (min) => `${min} min`,
  },
};

export interface DailyEditionPanelProps {
  stories: readonly HomeStory[];
  profile: PersonalizationProfile;
  onOpenArticle: (article: NewsArticle) => void;
  now?: Date;
}

export function DailyEditionPanel({ stories, profile, onOpenArticle, now }: DailyEditionPanelProps) {
  const { lang } = useI18n();
  const copy = EDITION_COPY[lang] ?? EDITION_COPY.de;
  const referenceNow = useMemo(() => now ?? new Date(), [now]);
  const initialEdition = useMemo(() => buildEdition(stories, profile, 3, referenceNow), [stories, profile, referenceNow]);
  const [progress, setProgress] = useState(() => loadEditionProgress(initialEdition.editionKey));

  const edition = useMemo(
    () => buildEdition(stories, profile, progress.minutes, referenceNow),
    [stories, profile, progress.minutes, referenceNow],
  );

  if (edition.items.length === 0) return null;

  const readSet = new Set(progress.readIds);
  const readCount = edition.items.filter(item => readSet.has(item.story.lead.id)).length;
  const isCompleted = Boolean(progress.completedAt) || readCount >= edition.items.length;
  const slotTitle = edition.slot === 'morning' ? copy.morning : copy.evening;
  const pct = Math.min(100, Math.round((readCount / edition.items.length) * 100));

  const updateProgress = (next: typeof progress) => {
    setProgress(next);
    saveEditionProgress(next);
  };

  const handleSelectMinutes = (minutes: EditionMinutes) => {
    updateProgress({ ...progress, editionKey: edition.editionKey, minutes, completedAt: undefined });
  };

  const handleOpenItem = (article: NewsArticle) => {
    const nextRead = readSet.has(article.id) ? progress.readIds : [...progress.readIds, article.id];
    const doneNow = nextRead.filter(id => edition.items.some(i => i.story.lead.id === id)).length >= edition.items.length;
    updateProgress({
      ...progress,
      editionKey: edition.editionKey,
      readIds: nextRead,
      completedAt: doneNow ? new Date().toISOString() : progress.completedAt,
    });
    onOpenArticle(article);
  };

  const handleFinish = () => {
    updateProgress({
      ...progress,
      editionKey: edition.editionKey,
      completedAt: new Date().toISOString(),
    });
  };

  const handleReopen = () => {
    updateProgress({
      ...progress,
      editionKey: edition.editionKey,
      readIds: [],
      completedAt: undefined,
    });
  };

  if (isCompleted) {
    return (
      <section
        data-testid="edition-completed-state"
        className="settings-group flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <CheckCircle2 size={20} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--ink)]">{copy.doneTitle}</p>
            <p className="text-xs text-[var(--muted)]">{copy.doneHint}</p>
          </div>
        </div>
        <button
          type="button"
          data-testid="edition-reopen-button"
          onClick={handleReopen}
          className="choice-pill inline-flex min-h-9 shrink-0 items-center gap-1.5 px-3 text-xs font-semibold"
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>{copy.reopen}</span>
        </button>
      </section>
    );
  }

  return (
    <section
      data-testid="daily-edition-panel"
      aria-label={slotTitle}
      className="settings-group space-y-3 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wide text-[var(--accent)]">{slotTitle}</p>
          <p className="text-xs text-[var(--muted)] tabular-nums">{copy.progress(readCount, edition.items.length)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([3, 5, 10] as const).map(min => (
            <button
              key={min}
              type="button"
              data-testid={`edition-minutes-${min}`}
              aria-pressed={edition.minutes === min}
              onClick={() => handleSelectMinutes(min)}
              className={`choice-pill min-h-8 px-2.5 text-xs font-semibold tabular-nums ${
                edition.minutes === min ? 'is-active' : ''
              }`}
            >
              {copy.minLabel(min)}
            </button>
          ))}
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--control)]" aria-hidden="true">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ol className="divide-y divide-[var(--line)]">
        {edition.items.map((item, idx) => {
          const isRead = readSet.has(item.story.lead.id);
          return (
            <li key={item.story.lead.id} data-testid="edition-item">
              <button
                type="button"
                onClick={() => handleOpenItem(item.story.lead)}
                className="flex w-full items-start gap-3 py-2.5 text-left transition-colors hover:text-[var(--accent)]"
              >
                <span className="w-5 shrink-0 pt-0.5 text-xs font-bold tabular-nums text-[var(--muted)]">
                  {idx + 1}.
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className={`text-sm font-bold leading-snug ${isRead ? 'text-[var(--muted)] line-through' : 'text-[var(--ink)]'}`}>
                    {item.story.lead.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                    <span>{item.story.lead.sourceName}</span>
                    {item.publisherCount > 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{copy.publishers(item.publisherCount)}</span>
                      </>
                    )}
                    {item.isOutsideInterests && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-indigo-700 dark:text-indigo-300">
                        <Compass size={11} aria-hidden="true" />
                        {copy.outsideBadge}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex justify-end border-t border-[var(--line)] pt-2.5">
        <button
          type="button"
          data-testid="edition-finish-button"
          onClick={handleFinish}
          className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold"
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>{copy.finishButton}</span>
        </button>
      </div>
    </section>
  );
}

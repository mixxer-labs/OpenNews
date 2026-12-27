import type { AppLanguage } from '../../types/news';
import type { DailyEdition, EditionSlot } from '../stories/dailyEdition';

export interface EditionChapter {
  id: string;
  index: number;
  title: string;
  sourceName: string;
  spokenText: string;
  estimatedSec: number;
  articleId?: string;
}

export interface EditionPlaylist {
  editionKey: string;
  title: string;
  lang: AppLanguage;
  chapters: EditionChapter[];
  totalEstimatedSec: number;
}

const SLOT_TITLES: Record<AppLanguage, Record<EditionSlot, string>> = {
  de: { morning: 'OpenNews Morgenausgabe', evening: 'OpenNews Abendausgabe' },
  en: { morning: 'OpenNews Morning Edition', evening: 'OpenNews Evening Edition' },
  fr: { morning: 'OpenNews Édition du matin', evening: 'OpenNews Édition du soir' },
  es: { morning: 'OpenNews Edición de la mañana', evening: 'OpenNews Edición de la tarde' },
  it: { morning: 'OpenNews Edizione del mattino', evening: 'OpenNews Edizione della sera' },
  pt: { morning: 'OpenNews Edição da manhã', evening: 'OpenNews Edição da noite' },
};

const INTRO_TEXT: Record<AppLanguage, (title: string, count: number) => string> = {
  de: (title, count) => `${title}. ${count} Themen für dich.`,
  en: (title, count) => `${title}. ${count} stories for you.`,
  fr: (title, count) => `${title}. ${count} sujets pour vous.`,
  es: (title, count) => `${title}. ${count} temas para ti.`,
  it: (title, count) => `${title}. ${count} notizie per te.`,
  pt: (title, count) => `${title}. ${count} temas para você.`,
};

function estimateSpokenSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(4, Math.ceil((words / 145) * 60));
}

export function buildEditionPlaylist(edition: DailyEdition, lang: AppLanguage): EditionPlaylist {
  const titles = SLOT_TITLES[lang] ?? SLOT_TITLES.de;
  const title = titles[edition.slot];
  const introBuilder = INTRO_TEXT[lang] ?? INTRO_TEXT.de;

  const introText = introBuilder(title, edition.items.length);
  const chapters: EditionChapter[] = [
    {
      id: `${edition.editionKey}-intro`,
      index: 0,
      title,
      sourceName: 'OpenNews',
      spokenText: introText,
      estimatedSec: estimateSpokenSeconds(introText),
    },
  ];

  edition.items.forEach((item, idx) => {
    const lead = item.story.lead;
    const summaryPart = lead.summary?.trim() ? ` ${lead.summary.trim()}` : '';
    const spokenText = `${lead.sourceName}: ${lead.title}.${summaryPart}`;
    chapters.push({
      id: `${edition.editionKey}-${lead.id}`,
      index: idx + 1,
      title: lead.title,
      sourceName: lead.sourceName,
      spokenText,
      estimatedSec: estimateSpokenSeconds(spokenText),
      articleId: lead.id,
    });
  });

  return {
    editionKey: edition.editionKey,
    title,
    lang,
    chapters,
    totalEstimatedSec: chapters.reduce((sum, ch) => sum + ch.estimatedSec, 0),
  };
}

export function nextChapterIndex(current: number, total: number): number | null {
  if (total <= 0) return null;
  const next = current + 1;
  return next < total ? next : null;
}

export function prevChapterIndex(current: number, total: number): number | null {
  if (total <= 0) return null;
  return current > 0 ? current - 1 : 0;
}

export function toMediaMetadataInit(
  chapter: EditionChapter,
  editionTitle: string,
): { title: string; artist: string; album: string } {
  return {
    title: chapter.title,
    artist: chapter.sourceName,
    album: editionTitle,
  };
}

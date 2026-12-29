import type { AppLanguage, SummaryStyle } from '../../types/news';

export const AI_OUTPUT_LANGUAGE_NAMES: Record<AppLanguage, string> = {
  de: 'Deutsch',
  en: 'English',
  fr: 'Français',
  es: 'Español',
  it: 'Italiano',
  pt: 'Português',
};

export const SUMMARY_STYLES = {
  highlights: { label: 'Kernaussagen', instruction: 'Fasse die Kernaussagen neutral auf Deutsch zusammen.', max: 4 },
  'five-w': { label: '5 W-Fragen', instruction: 'Beantworte nach Möglichkeit Wer, Was, Wann, Wo und Warum auf Deutsch. Kennzeichne fehlende Angaben.', max: 5 },
  plain: { label: 'Einfach erklärt', instruction: 'Fasse den Artikel auf Deutsch in B1-Sprache mit kurzen Sätzen zusammen.', max: 4 },
  english: { label: 'Auf Englisch', instruction: 'Fasse den Artikel neutral auf Englisch zusammen.', max: 4 },
} satisfies Record<SummaryStyle, { label: string; instruction: string; max: number }>;

export function getSummaryInstruction(style: SummaryStyle, lang: AppLanguage = 'de'): string {
  if (lang === 'de') {
    return SUMMARY_STYLES[style].instruction;
  }
  if (style === 'english') {
    return 'Summarize the article neutrally in English.';
  }
  const targetLang = AI_OUTPUT_LANGUAGE_NAMES[lang] ?? 'English';
  if (style === 'five-w') {
    return `Answer Who, What, When, Where, and Why where possible in ${targetLang}. Clearly mark missing details.`;
  }
  if (style === 'plain') {
    return `Summarize the article in ${targetLang} using plain B1-level language and short sentences.`;
  }
  return `Summarize the key points neutrally in ${targetLang}.`;
}

const SUMMARY_STYLE_LABELS: Record<AppLanguage, Record<SummaryStyle, string>> = {
  de: { highlights: 'Kernaussagen', 'five-w': '5 W-Fragen', plain: 'Einfach erklärt', english: 'Auf Englisch' },
  en: { highlights: 'Key points', 'five-w': '5 W questions', plain: 'Plain language', english: 'In English' },
  fr: { highlights: 'Points clés', 'five-w': '5 questions', plain: 'Langage simple', english: 'En anglais' },
  es: { highlights: 'Puntos clave', 'five-w': '5 preguntas', plain: 'Lenguaje sencillo', english: 'En inglés' },
  it: { highlights: 'Punti chiave', 'five-w': '5 domande', plain: 'Linguaggio semplice', english: 'In inglese' },
  pt: { highlights: 'Pontos-chave', 'five-w': '5 perguntas', plain: 'Linguagem simples', english: 'Em inglês' },
};

export function getSummaryStyleLabel(style: SummaryStyle, lang: AppLanguage = 'de'): string {
  return (SUMMARY_STYLE_LABELS[lang] ?? SUMMARY_STYLE_LABELS.de)[style];
}

export function resolveSummaryStyle(value: unknown): SummaryStyle {
  return typeof value === 'string' && Object.hasOwn(SUMMARY_STYLES, value) ? value as SummaryStyle : 'highlights';
}

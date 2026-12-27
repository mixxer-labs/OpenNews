import type { AppLanguage } from '../../types/news';

const STOP_WORDS: Record<AppLanguage, ReadonlySet<string>> = {
  de: new Set([
    'der', 'die', 'das', 'ein', 'eine', 'einer', 'eines', 'einem', 'einen', 'und', 'oder', 'aber',
    'dass', 'mit', 'von', 'für', 'auf', 'ist', 'sind', 'war', 'waren', 'wird', 'werden', 'wurde',
    'wurden', 'hat', 'haben', 'hatte', 'nach', 'über', 'unter', 'bei', 'aus', 'zum', 'zur', 'dem',
    'den', 'des', 'sich', 'nicht', 'auch', 'noch', 'wie', 'was', 'wer', 'wir', 'ihr', 'sie', 'man',
    'als', 'mehr', 'vor', 'durch', 'sein', 'seine', 'seiner', 'seinem', 'dies', 'diese', 'dieser',
    'dieses', 'soll', 'kann', 'können', 'muss', 'müssen', 'wieder', 'schon', 'doch', 'hier', 'dort',
  ]),
  en: new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'has', 'have', 'had',
    'into', 'over', 'after', 'about', 'will', 'would', 'could', 'should', 'more', 'most', 'some',
    'such', 'their', 'there', 'they', 'been', 'being', 'also', 'than', 'then', 'when', 'where', 'which',
    'while', 'only', 'other', 'very', 'just', 'like', 'back', 'even', 'last', 'said', 'says',
  ]),
  fr: new Set([
    'dans', 'avec', 'pour', 'plus', 'sont', 'cette', 'tout', 'tous', 'mais', 'vous', 'nous', 'elle',
    'elles', 'comme', 'leur', 'leurs', 'entre', 'aussi', 'sans', 'être', 'etre', 'fait', 'après',
    'apres', 'avant', 'sous', 'chez', 'dont', 'notre', 'votre', 'pour', 'avoir', 'était', 'etait',
    'sont', 'dans', 'par', 'sur', 'les', 'des', 'une', 'est', 'qui', 'que',
  ]),
  es: new Set([
    'para', 'como', 'pero', 'todo', 'todos', 'esta', 'este', 'esto', 'sobre', 'cuando', 'donde',
    'desde', 'hasta', 'también', 'tambien', 'tiene', 'puede', 'fueron', 'sido', 'hace', 'entre',
    'unas', 'unos', 'tras', 'ante', 'ellos', 'ellas', 'estos', 'estas', 'más', 'mas', 'muy', 'por',
    'con', 'sin', 'una', 'los', 'las', 'del', 'que',
  ]),
  it: new Set([
    'della', 'dello', 'delle', 'degli', 'nella', 'nello', 'nelle', 'negli', 'sulla', 'dalla',
    'sono', 'stato', 'stata', 'stati', 'essere', 'hanno', 'anche', 'come', 'tutto', 'tutti',
    'questo', 'questa', 'questi', 'quello', 'quella', 'dopo', 'prima', 'molto', 'verso', 'senza',
    'per', 'con', 'non', 'una', 'che', 'del', 'dei', 'gli',
  ]),
  pt: new Set([
    'pelo', 'pela', 'pelos', 'pelas', 'mais', 'muito', 'esse', 'essa', 'isso', 'isto', 'foram',
    'seria', 'pode', 'ainda', 'depois', 'antes', 'também', 'tambem', 'você', 'voce', 'eles', 'elas',
    'seus', 'suas', 'numa', 'numas', 'entre', 'sobre', 'para', 'como', 'pero', 'todo', 'todos',
    'esta', 'este', 'uma', 'dos', 'das', 'que', 'por', 'com',
  ]),
};

const EXTRACTIVE_LABELS: Record<AppLanguage, string> = {
  de: 'Originalsätze',
  en: 'Original sentences',
  fr: 'Phrases originales',
  es: 'Frases originales',
  it: 'Frasi originali',
  pt: 'Frases originais',
};

const ABBREVIATIONS = new Set([
  'z', 'b', 'dr', 'prof', 'mr', 'mrs', 'ms', 'st', 'nr', 'mio', 'mrd', 'bzw', 'etc', 'ca', 'vgl',
  'u', 'a', 'd', 'h', 'vs', 'inc', 'ltd', 'jr', 'sr', 'no', 'vol', 'fig', 'ed', 'al', 'm', 'mme',
  'mlle', 'sr', 'sra', 'sig', 'dott', 'ing', 'avv', 'jan', 'feb', 'mär', 'apr', 'jun', 'jul', 'aug',
  'sep', 'sept', 'okt', 'nov', 'dez', 'oct', 'dec', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun',
]);

const CREDIT_PREFIX_RE = /^(?:Foto|Bild|Stand|Quelle|Video|Audio|Photo|Credit|Source)\s*:/i;

export function extractiveSummaryLabel(lang: AppLanguage = 'de'): string {
  return EXTRACTIVE_LABELS[lang] ?? EXTRACTIVE_LABELS.de;
}

export function normalizeCompareText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function areSentencesTooSimilar(a: string, b: string): boolean {
  const na = normalizeCompareText(a);
  const nb = normalizeCompareText(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 24 && nb.length >= 24 && (na.includes(nb) || nb.includes(na))) return true;
  const setA = new Set(na.split(' ').filter(w => w.length >= 4));
  const setB = new Set(nb.split(' ').filter(w => w.length >= 4));
  if (setA.size < 3 || setB.size < 3) return false;
  let shared = 0;
  for (const w of setA) if (setB.has(w)) shared++;
  return shared / Math.min(setA.size, setB.size) >= 0.72;
}

function endsWithAbbreviation(prefix: string): boolean {
  const match = /([A-Za-zÄÖÜäöüß]{1,6})\.$/.exec(prefix.trimEnd());
  if (!match) return false;
  const token = match[1].toLowerCase();
  return ABBREVIATIONS.has(token) || token.length === 1;
}

export function splitOriginalSentences(text: string, lang: AppLanguage = 'de'): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  let rawSegments: string[];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(lang, { granularity: 'sentence' });
    rawSegments = [...segmenter.segment(cleaned)].map(item => item.segment.trim()).filter(Boolean);
  } else {
    rawSegments = cleaned.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  }

  // Merge segments split inside common abbreviations (e.g. "Dr. Weber", "z. B.", "14,5 Mio. Euro").
  const merged: string[] = [];
  for (const seg of rawSegments) {
    if (merged.length > 0 && endsWithAbbreviation(merged[merged.length - 1])) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${seg}`;
    } else {
      merged.push(seg);
    }
  }

  return merged.filter(s => s.length >= 10 && !CREDIT_PREFIX_RE.test(s));
}

/**
 * Purely local extractive summarizer: selects up to `max` unchanged original
 * sentences in their original order across all 6 supported languages.
 */
export function summarizeExtractive(
  text: string,
  lang: AppLanguage = 'de',
  max: number = 3,
): string[] {
  if (!text || max <= 0) return [];
  const rawSentences = splitOriginalSentences(text, lang);
  const unique: string[] = [];
  for (const sentence of rawSentences) {
    if (!unique.some(existing => areSentencesTooSimilar(existing, sentence))) {
      unique.push(sentence);
    }
  }
  if (unique.length <= max) return unique;

  const stopWords = STOP_WORDS[lang] ?? STOP_WORDS.de;
  const freq = new Map<string, number>();
  for (const sentence of unique) {
    const tokens = new Set(
      normalizeCompareText(sentence)
        .split(' ')
        .filter(w => w.length >= 4 && !stopWords.has(w)),
    );
    for (const token of tokens) {
      freq.set(token, (freq.get(token) ?? 0) + 1);
    }
  }

  const scored = unique.map((sentence, idx) => {
    const tokens = new Set(
      normalizeCompareText(sentence)
        .split(' ')
        .filter(w => w.length >= 4 && !stopWords.has(w)),
    );
    let score = 0;
    for (const token of tokens) {
      const f = freq.get(token) ?? 0;
      if (f >= 2) score += Math.min(2, f * 0.55);
      else score += 0.15;
    }
    if (/\b\d+(?:[.,]\d+)?\s*(?:%|Prozent|percent|Euro|Mio\.?|Mrd\.?|Millionen|Milliarden|km|°C)?\b/i.test(sentence)) {
      score += 1.1;
    }
    if (sentence.length >= 55 && sentence.length <= 210) score += 1.2;
    else if (sentence.length > 260) score -= 0.8;
    if (idx === 0) score += 0.8;
    else if (idx < 3) score += 0.4;
    else if (idx >= unique.length - 1) score += 0.25;
    if (/^[„"«]/.test(sentence)) score -= 0.4;
    return { sentence, idx, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .sort((a, b) => a.idx - b.idx)
    .map(item => item.sentence);
}

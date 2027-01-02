import type { AppLanguage, NewsArticle } from '../../types/news';

export type StoryDiversityKind = 'balanced' | 'public-only' | 'international-only';

export interface StoryDiversityResult {
  kind: StoryDiversityKind;
  label: string;
  publicCount: number;
  privateDomesticCount: number;
  internationalCount: number;
}

const PUBLIC_SERVICE_PREFIXES = [
  'tagesschau',
  'zdfheute',
  'deutschlandfunk',
  'dlf',
  'br24',
  'wdr',
  'ndr',
  'swr',
  'mdr',
  'rbb',
  'hr',
  'sr',
  'orf',
  'srf',
  'rts',
  'rsi',
  'dw',
  'bbc',
  'npr',
  'franceinfo',
  'rtp',
  'rai',
  'rtve',
];

const INTERNATIONAL_PREFIXES = [
  'bbc',
  'guardian',
  'npr',
  'reuters',
  'ap-',
  'apnews',
  'aljazeera',
  'lemonde',
  'franceinfo',
  'elpais',
  'eldiario',
  'repubblica',
  'corriere',
  'publico',
  'rtp',
  'rai',
  'rtve',
  'nytimes',
  'washingtonpost',
  'euronews',
  'politico',
  'ft',
  'economist',
];

const LABELS: Record<AppLanguage, Record<StoryDiversityKind, string>> = {
  de: {
    balanced: 'Breiter Mix',
    'public-only': 'Nur ÖRR',
    'international-only': 'Nur international',
  },
  en: {
    balanced: 'Broad mix',
    'public-only': 'Public only',
    'international-only': 'International only',
  },
  fr: {
    balanced: 'Mix varié',
    'public-only': 'Service public',
    'international-only': 'International',
  },
  es: {
    balanced: 'Mix amplio',
    'public-only': 'Solo públicos',
    'international-only': 'Solo internacional',
  },
  it: {
    balanced: 'Mix ampio',
    'public-only': 'Solo pubblici',
    'international-only': 'Solo estero',
  },
  pt: {
    balanced: 'Mix amplo',
    'public-only': 'Só públicos',
    'international-only': 'Só internacional',
  },
};

function matchesPrefix(sourceId: string, prefixes: readonly string[]): boolean {
  const id = sourceId.toLowerCase();
  return prefixes.some(prefix => id === prefix || id.startsWith(`${prefix}-`) || id.startsWith(`${prefix}_`) || id.startsWith(prefix));
}

/**
 * Classifies publisher diversity locally without political bias labels.
 * Returns a concise pill badge only once at least 3 distinct sources cover a story.
 */
export function analyzeStoryDiversity(
  reports: readonly Pick<NewsArticle, 'sourceId'>[],
  lang: AppLanguage = 'de',
): StoryDiversityResult | null {
  const seen = new Set<string>();
  let publicCount = 0;
  let privateDomesticCount = 0;
  let internationalCount = 0;

  for (const report of reports) {
    const id = (report.sourceId || '').toLowerCase();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const isPublic = matchesPrefix(id, PUBLIC_SERVICE_PREFIXES);
    const isIntl = matchesPrefix(id, INTERNATIONAL_PREFIXES);

    if (isPublic) publicCount++;
    if (isIntl) internationalCount++;
    if (!isPublic && !isIntl) privateDomesticCount++;
  }

  if (seen.size < 3) return null;

  const copy = LABELS[lang] ?? LABELS.de;
  let kind: StoryDiversityKind = 'balanced';

  if (publicCount === seen.size && internationalCount === 0) {
    kind = 'public-only';
  } else if (internationalCount === seen.size) {
    kind = 'international-only';
  }

  return {
    kind,
    label: copy[kind],
    publicCount,
    privateDomesticCount,
    internationalCount,
  };
}

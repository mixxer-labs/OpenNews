import type { AppLanguage, NewsArticle, NewsSource } from '../../types/news.ts';

export type SourceOwnershipType =
  | 'public'
  | 'private'
  | 'party-affiliated'
  | 'state'
  | 'nonprofit'
  | 'cooperative';

export type SourcePaywallModel = 'free' | 'freemium' | 'paywall';

export interface SourceFact {
  sourceId: string;
  owner: string;
  ownershipType: SourceOwnershipType;
  country: string;
  paywallModel: SourcePaywallModel;
  evidenceUrl: string;
  checkedAt: string;
}

const CHECKED_AT = '2026-12-27';

/**
 * Verified primary-source ownership & paywall metadata for major catalog sources.
 * Every entry carries a primary evidence URL (Impressum, statute, or charter).
 * Any source missing from this map returns `null` so the UI displays "nicht geprüft".
 */
export const SOURCE_FACTS: Readonly<Record<string, SourceFact>> = {
  tagesschau: {
    sourceId: 'tagesschau',
    owner: 'ARD / NDR (Anstalt des öffentlichen Rechts)',
    ownershipType: 'public',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://www.tagesschau.de/impressum',
    checkedAt: CHECKED_AT,
  },
  'sportschau-rss': {
    sourceId: 'sportschau-rss',
    owner: 'ARD / WDR (Anstalt des öffentlichen Rechts)',
    ownershipType: 'public',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://www.sportschau.de/impressum',
    checkedAt: CHECKED_AT,
  },
  zdfheute: {
    sourceId: 'zdfheute',
    owner: 'ZDF (Anstalt des öffentlichen Rechts)',
    ownershipType: 'public',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://www.zdf.de/impressum',
    checkedAt: CHECKED_AT,
  },
  deutschlandfunk: {
    sourceId: 'deutschlandfunk',
    owner: 'Deutschlandradio (Körperschaft des öffentlichen Rechts)',
    ownershipType: 'public',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://www.deutschlandradio.de/impressum',
    checkedAt: CHECKED_AT,
  },
  'dlf-kultur': {
    sourceId: 'dlf-kultur',
    owner: 'Deutschlandradio (Körperschaft des öffentlichen Rechts)',
    ownershipType: 'public',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://www.deutschlandradio.de/impressum',
    checkedAt: CHECKED_AT,
  },
  dw: {
    sourceId: 'dw',
    owner: 'Deutsche Welle (Anstalt des öffentlichen Rechts)',
    ownershipType: 'public',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://www.dw.com/de/impressum/a-15665419',
    checkedAt: CHECKED_AT,
  },
  orf: {
    sourceId: 'orf',
    owner: 'ORF – Österreichischer Rundfunk (Stiftung öffentlichen Rechts)',
    ownershipType: 'public',
    country: 'AT',
    paywallModel: 'free',
    evidenceUrl: 'https://orf.at/stories/impressum/',
    checkedAt: CHECKED_AT,
  },
  srf: {
    sourceId: 'srf',
    owner: 'SRG SSR / Schweizer Radio und Fernsehen',
    ownershipType: 'public',
    country: 'CH',
    paywallModel: 'free',
    evidenceUrl: 'https://www.srf.ch/unternehmen/impressum',
    checkedAt: CHECKED_AT,
  },
  spiegel: {
    sourceId: 'spiegel',
    owner: 'SPIEGEL-Verlag Rudolf Augstein GmbH & Co. KG (Mitarbeiter KG, G+J, Augstein)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.spiegel.de/impressum',
    checkedAt: CHECKED_AT,
  },
  zeit: {
    sourceId: 'zeit',
    owner: 'Zeitverlag Gerd Bucerius GmbH & Co. KG (DvH Medien & Holtzbrinck)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.zeit.de/impressum',
    checkedAt: CHECKED_AT,
  },
  faz: {
    sourceId: 'faz',
    owner: 'Frankfurter Allgemeine Zeitung GmbH (FAZIT-Stiftung)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.faz.net/impressum',
    checkedAt: CHECKED_AT,
  },
  sueddeutsche: {
    sourceId: 'sueddeutsche',
    owner: 'Süddeutsche Zeitung GmbH (SWMH)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.sueddeutsche.de/impressum',
    checkedAt: CHECKED_AT,
  },
  handelsblatt: {
    sourceId: 'handelsblatt',
    owner: 'Handelsblatt Media Group (DvH Medien)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.handelsblatt.com/impressum',
    checkedAt: CHECKED_AT,
  },
  wiwo: {
    sourceId: 'wiwo',
    owner: 'Handelsblatt Media Group (DvH Medien)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.wiwo.de/impressum/',
    checkedAt: CHECKED_AT,
  },
  welt: {
    sourceId: 'welt',
    owner: 'Axel Springer Deutschland GmbH (Axel Springer SE)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.welt.de/services/article157550705/Impressum.html',
    checkedAt: CHECKED_AT,
  },
  bild: {
    sourceId: 'bild',
    owner: 'Axel Springer Deutschland GmbH (Axel Springer SE)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.bild.de/corporate-site/impressum/bild-de/impressum-30746918.bild.html',
    checkedAt: CHECKED_AT,
  },
  taz: {
    sourceId: 'taz',
    owner: 'taz, die tageszeitung Verlagsgenossenschaft eG',
    ownershipType: 'cooperative',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://taz.de/Impressum/!114842/',
    checkedAt: CHECKED_AT,
  },
  heise: {
    sourceId: 'heise',
    owner: 'Heise Medien GmbH & Co. KG (Heise Gruppe)',
    ownershipType: 'private',
    country: 'DE',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.heise.de/impressum.html',
    checkedAt: CHECKED_AT,
  },
  netzpolitik: {
    sourceId: 'netzpolitik',
    owner: 'netzpolitik.org e. V. (gemeinnütziger Verein)',
    ownershipType: 'nonprofit',
    country: 'DE',
    paywallModel: 'free',
    evidenceUrl: 'https://netzpolitik.org/impressum/',
    checkedAt: CHECKED_AT,
  },
  nzz: {
    sourceId: 'nzz',
    owner: 'Neue Zürcher Zeitung AG (Streubesitz)',
    ownershipType: 'private',
    country: 'CH',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.nzz.ch/impressum',
    checkedAt: CHECKED_AT,
  },
  standard: {
    sourceId: 'standard',
    owner: 'STANDARD Verlagsgesellschaft m.b.H. (STANDARD Medien AG)',
    ownershipType: 'private',
    country: 'AT',
    paywallModel: 'freemium',
    evidenceUrl: 'https://www.derstandard.at/impressum',
    checkedAt: CHECKED_AT,
  },
  bbc: {
    sourceId: 'bbc',
    owner: 'British Broadcasting Corporation (Royal Charter)',
    ownershipType: 'public',
    country: 'UK',
    paywallModel: 'free',
    evidenceUrl: 'https://www.bbc.co.uk/aboutthebbc/governance/charter',
    checkedAt: CHECKED_AT,
  },
  guardian: {
    sourceId: 'guardian',
    owner: 'Guardian News & Media (The Scott Trust)',
    ownershipType: 'nonprofit',
    country: 'UK',
    paywallModel: 'free',
    evidenceUrl: 'https://www.theguardian.com/the-scott-trust',
    checkedAt: CHECKED_AT,
  },
};

export function getSourceFact(sourceId: string): SourceFact | null {
  const key = sourceId.trim().toLowerCase();
  return Object.hasOwn(SOURCE_FACTS, key) ? SOURCE_FACTS[key] : null;
}

export interface StoryBlindspotSummary {
  singleOwnershipType: SourceOwnershipType | null;
  singleCountry: string | null;
  singleLanguage: AppLanguage | null;
  checkedSourceCount: number;
  uncheckedSourceCount: number;
}

/**
 * Computes strictly descriptive diversity observations across a story's reports
 * (never ideological or judgmental labels).
 */
export function analyzeStoryBlindspot(
  reports: readonly Pick<NewsArticle, 'sourceId'>[],
  sourcesById?: ReadonlyMap<string, Pick<NewsSource, 'language' | 'region'>>,
): StoryBlindspotSummary {
  const uniqueSourceIds = [...new Set(reports.map(r => r.sourceId))];
  if (uniqueSourceIds.length < 2) {
    return {
      singleOwnershipType: null,
      singleCountry: null,
      singleLanguage: null,
      checkedSourceCount: uniqueSourceIds.filter(id => getSourceFact(id) !== null).length,
      uncheckedSourceCount: uniqueSourceIds.filter(id => getSourceFact(id) === null).length,
    };
  }

  const ownershipTypes = new Set<SourceOwnershipType>();
  const countries = new Set<string>();
  const languages = new Set<AppLanguage>();
  let checkedSourceCount = 0;
  let uncheckedSourceCount = 0;

  for (const id of uniqueSourceIds) {
    const fact = getSourceFact(id);
    if (fact) {
      checkedSourceCount += 1;
      ownershipTypes.add(fact.ownershipType);
      countries.add(fact.country);
    } else {
      uncheckedSourceCount += 1;
    }
    const meta = sourcesById?.get(id);
    if (meta?.region) countries.add(meta.region.toUpperCase());
    if (meta?.language) languages.add(meta.language);
  }

  return {
    singleOwnershipType: uncheckedSourceCount === 0 && ownershipTypes.size === 1 ? [...ownershipTypes][0] : null,
    singleCountry: countries.size === 1 ? [...countries][0] : null,
    singleLanguage: languages.size === 1 ? [...languages][0] : null,
    checkedSourceCount,
    uncheckedSourceCount,
  };
}

import { isTrackingPixelUrl } from '../reader/articleMedia';
import type { NewsCategory, NewsSource } from '../../types/news';

const STOP_WORDS = new Set([
  // DE
  'der', 'die', 'das', 'ein', 'eine', 'einer', 'eines', 'und', 'oder', 'aber',
  'mit', 'von', 'für', 'auf', 'ist', 'sind', 'war', 'wird', 'werden', 'hat',
  'haben', 'nach', 'über', 'unter', 'bei', 'aus', 'zum', 'zur', 'dem', 'den',
  'des', 'sich', 'nicht', 'auch', 'noch', 'wie', 'was', 'wer', 'wir', 'ihr',
  'sie', 'man', 'als', 'dass', 'mehr', 'neue', 'neuer', 'neues', 'vor', 'durch',
  // EN
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'has', 'have', 'into', 'over', 'after', 'about', 'will', 'new', 'more',
  // FR
  'dans', 'avec', 'pour', 'plus', 'sont', 'cette', 'tout', 'tous', 'mais', 'vous',
  'nous', 'elle', 'elles', 'comme', 'leur', 'leurs', 'entre', 'aussi', 'sans', 'être',
  'etre', 'fait', 'après', 'apres', 'avant', 'sous', 'chez', 'dont', 'notre', 'votre',
  // ES
  'para', 'como', 'pero', 'todo', 'todos', 'esta', 'este', 'esto', 'sobre', 'cuando',
  'donde', 'desde', 'hasta', 'también', 'tambien', 'tiene', 'puede', 'fueron', 'sido',
  'hace', 'entre', 'unas', 'unos', 'tras', 'ante', 'ellos', 'ellas', 'esta', 'estos',
  // IT
  'della', 'dello', 'delle', 'degli', 'nella', 'nello', 'nelle', 'negli', 'sulla', 'dalla',
  'sono', 'stato', 'stata', 'stati', 'essere', 'hanno', 'anche', 'come', 'tutto', 'tutti',
  'questo', 'questa', 'questi', 'quello', 'quella', 'dopo', 'prima', 'molto', 'verso', 'senza',
  // PT
  'pelo', 'pela', 'pelos', 'pelas', 'mais', 'muito', 'esse', 'essa', 'isso', 'isto',
  'foram', 'seria', 'pode', 'ainda', 'depois', 'antes', 'também', 'tambem', 'você', 'voce',
  'eles', 'elas', 'seus', 'suas', 'numa', 'numas', 'pela', 'pelas', 'entre', 'sobre',
]);

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  nbsp: ' ', thinsp: ' ', ensp: ' ', emsp: ' ',
  shy: '', zwj: '', zwnj: '',
  ndash: '–', mdash: '—', hellip: '…',
  bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', sbquo: '‚',
  laquo: '«', raquo: '»', euro: '€', sect: '§', copy: '©', reg: '®', trade: '™',
  times: '×', middot: '·', bull: '•',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß',
  eacute: 'é', Eacute: 'É', egrave: 'è', Egrave: 'È', ecirc: 'ê', Ecirc: 'Ê', euml: 'ë', Euml: 'Ë',
  agrave: 'à', Agrave: 'À', aacute: 'á', Aacute: 'Á', acirc: 'â', Acirc: 'Â', atilde: 'ã', Atilde: 'Ã',
  ccedil: 'ç', Ccedil: 'Ç', ntilde: 'ñ', Ntilde: 'Ñ',
  oacute: 'ó', Oacute: 'Ó', ograve: 'ò', Ograve: 'Ò', ocirc: 'ô', Ocirc: 'Ô', otilde: 'õ', Otilde: 'Õ',
  ugrave: 'ù', Ugrave: 'Ù', uacute: 'ú', Uacute: 'Ú', ucirc: 'û', Ucirc: 'Û',
  igrave: 'ì', Igrave: 'Ì', iacute: 'í', Iacute: 'Í', icirc: 'î', Icirc: 'Î', iuml: 'ï', Iuml: 'Ï',
  oelig: 'œ', OElig: 'Œ', iquest: '¿', iexcl: '¡', deg: '°', ordm: 'º', ordf: 'ª',
};

const NAMED_ENTITY_RE = new RegExp(`&(${Object.keys(NAMED_HTML_ENTITIES).join('|')});`, 'g');

export function asArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

export function getText(val: unknown): string {
  if (val == null) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (obj['#text'] !== undefined) return String(obj['#text']);
    if (obj['@_href'] !== undefined) return String(obj['@_href']);
  }
  return '';
}

export function records(value: unknown): Record<string, unknown>[] {
  return asArray(value).filter(
    (record): record is Record<string, unknown> => typeof record === 'object' && record !== null,
  );
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(NAMED_ENTITY_RE, (_, name: string) => NAMED_HTML_ENTITIES[name] ?? `&${name};`)
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+|x[\da-f]+);/gi, (entity, digits: string) => {
      const point = /^x/i.test(digits) ? Number.parseInt(digits.slice(1), 16) : Number(digits);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : entity;
    });
}

const PLACEHOLDER_TEXT_RE = /^(?:none|null|undefined|n\/a)$/i;

export function stripHtml(html: string): string {
  if (!html) return '';
  const stripped = html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script[\s\S]*?<\/script\s*[^>]*>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style\s*[^>]*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');
  const cleaned = decodeHtmlEntities(stripped)
    .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\[(?:AUDIO|VIDEO|BILD|FOTO|LIVE|LIVESTREAM|PODCAST)\]\s*/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return PLACEHOLDER_TEXT_RE.test(cleaned) ? '' : cleaned;
}

const RSS_FEED_BOILERPLATE =
  /^(?:The post .+ appeared first on .+|Der Beitrag .+ erschien zuerst auf .+|(?:Weiterlesen|Read more|Mehr lesen)(?:\s*[.…»›→]*)?|Foto\s*:|Bild\s*:|Stand\s*:|Quelle\s*:)/i;

export function extractParagraphs(htmlOrText: string, fallbackSummary: string): string[] {
  const clean = stripHtml(htmlOrText);
  const parts = clean
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 24 && !RSS_FEED_BOILERPLATE.test(p));
  if (parts.length > 0) return parts.slice(0, 24);
  if (fallbackSummary.trim().length > 0) return [fallbackSummary.trim()];
  return [];
}

export function isTinyImageAttributes(attrs: string): boolean {
  const widthMatch = attrs.match(/\bwidth\s*=\s*["']?(\d+)/i);
  const heightMatch = attrs.match(/\bheight\s*=\s*["']?(\d+)/i);
  const w = widthMatch ? Number(widthMatch[1]) : undefined;
  const h = heightMatch ? Number(heightMatch[1]) : undefined;
  return (w !== undefined && w > 0 && w <= 24) || (h !== undefined && h > 0 && h <= 24);
}

export function extractFirstImageFromHtml(html: string): string | undefined {
  if (!html) return undefined;
  for (const match of html.matchAll(/<img\b([^>]+)>/gi)) {
    const attrs = match[1];
    if (isTinyImageAttributes(attrs)) continue;
    const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/i);
    const rawSrc = srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3];
    if (rawSrc && /^https?:\/\//i.test(rawSrc)) {
      const candidate = decodeHtmlEntities(rawSrc);
      if (!isTrackingPixelUrl(candidate)) return candidate;
    }
  }
  return undefined;
}

export function extractKeywords(title: string, summary: string): string[] {
  const words = `${title} ${summary}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const w of words) {
    if (!seen.has(w)) {
      seen.add(w);
      result.push(w);
      if (result.length >= 10) break;
    }
  }
  return result;
}

const feedSections = new Map<string, NewsSource['category']>([
  ['politik', 'politics'], ['inland', 'politics'], ['ausland', 'politics'], ['politics', 'politics'], ['politique', 'politics'], ['política', 'politics'], ['politica', 'politics'],
  ['wirtschaft', 'economy'], ['finanzen', 'economy'], ['business', 'economy'], ['economy', 'economy'], ['économie', 'economy'], ['economie', 'economy'], ['economía', 'economy'], ['economia', 'economy'],
  ['technologie', 'technology'], ['digital', 'technology'], ['netzwelt', 'technology'], ['tech', 'technology'], ['technology', 'technology'], ['tecnología', 'technology'], ['tecnologia', 'technology'], ['it-sicherheit', 'technology'], ['cybersecurity', 'technology'],
  ['wissenschaft', 'science'], ['wissen', 'science'], ['science', 'science'], ['sciences', 'science'], ['ciencia', 'science'], ['scienza', 'science'], ['ciência', 'science'],
  ['europa', 'europe'], ['europe', 'europe'],
  ['gesellschaft', 'society'], ['panorama', 'society'], ['gesundheit', 'society'], ['society', 'society'], ['société', 'society'], ['sociedad', 'society'], ['società', 'society'], ['sociedade', 'society'],
  ['kultur', 'culture'], ['feuilleton', 'culture'], ['medien', 'culture'], ['culture', 'culture'], ['cultura', 'culture'],
  ['sport', 'sport'], ['fußball', 'sport'], ['football', 'sport'], ['sports', 'sport'], ['deportes', 'sport'], ['desporto', 'sport'], ['esportes', 'sport'], ['calcio', 'sport'], ['fútbol', 'sport'], ['futebol', 'sport'],
]);

function matchCategoryText(hay: string): Exclude<NewsCategory, 'all' | 'for-you'> | undefined {
  if (/\b(datenleck[\p{L}]*|datenpanne[\p{L}]*|datendiebstahl|data breach|data leak|vulnerabilit[\p{L}]*|flaws in .* systems?|exposed by flaws|sicherheitslücke[\p{L}]*|it-sicherheit|cyberangriff[\p{L}]*|cyberattacke[\p{L}]*|cyberkrimin[\p{L}]*|cybersecurity|ransomware|malware|trojaner|phishing|zero-?day|hackerangriff[\p{L}]*|passwort-?leak|passwörter geleakt|dsgvo|datenschutzpanne)\b/u.test(hay)) {
    return 'technology';
  }
  if (/\b(sport|sports|deportes|desporto|esportes|bundesliga|fußball|fussball|fútbol|futebol|calcio|ligue 1|la liga|serie a|champions league|europa league|conference league|wm-star|wm-qualifikation|olympia|formel 1|tennis|handball|eishockey|biathlon|ski-weltcup|weltcup|fc bayern|bvb|borussia|dfb|bundestrainer|torwart|spieltag|transfermarkt|abstiegskampf|meisterschale|nba|nfl|nhl|tour de france|grand slam|champions)\b/u.test(hay)) {
    return 'sport';
  }
  if (/\b(eu-kommission|eu-parlament|europaparlament|europäische union|europapolitik|eu-gipfel|eu-staaten|brüssel|bruxelles|bruselas|ezb|bce|eurozone|strasbourg|schengen|eu-|union européenne|unión europea|unione europea|união europeia)\b/u.test(hay)) {
    return 'europe';
  }
  if (/(?:^|[\s\-:„"‚'(/])(?:[\p{L}]*politik|politique|pol[ií]tica|bundestag|bundesrat|bundesregierung|landesregierung|staatsregierung|regierung|gouvernement|gobierno|governo|kanzler(?:amt|in)?|(?:ober)?bürgermeister(?:in|wahl(?:en)?)?|kommunalwahl(?:en)?|landtag(?:swahl(?:en)?)?|bundestagswahl(?:en)?|europawahl(?:en)?|stichwahl(?:en)?|neuwahl(?:en)?|wahl(?:kampf|en|ergebnis[\p{L}]*|kreis[\p{L}]*)?|stadtrat|gemeinderat|landrat|kreistag|[eé]lections?|elecciones|elezioni|elei[cç][oõ]es|partei(?:en)?|koalition|diplomatie|diplomacia|nato|otan|ukraine|ucrania|gaza|minister(?:ium|in|präsident[\p{L}]*)?|ministre|ministro|renten(?:streit|paket|reform|alter|kasse|politik)|rente mit 63|respekt-rente|sozialstaat|bundeswehr|sanktion(?:en)?|parlament|parlamento|parlement|senat|s[eé]nat|senado|kongress|congreso|waffenruhe|asyl[\p{L}]*|migration)\b/u.test(hay)) {
    return 'politics';
  }
  if (/(?:^|[\s\-:„"‚'(/])(?:[\p{L}]*wirtschaft|wirtschafts[\p{L}]*|[eé]conomie|econom[ií]a|börse|bourse|bolsa|borsa|dax|cac 40|ibex|inflation|inflaci[oó]n|inflazione|infla[cç][aã]o|aktien|konjunktur|unternehmen|entreprises?|empresas?|handel(?:sstreit|skrieg)?|zinsen|leitzins|bank(?:en)?|banques?|bancos?|euro-?kurs|milliarden euro|millionen euro|zölle|us-zölle|strafzölle|zollkonflikt|aranceles|dazi|tarifas|tarifvertr[\p{L}]*|arbeitsmarkt|gewerkschaft|insolvenz|stellenabbau|quartalszahlen|milliarden|autoindustrie|energiepreis|strompreis|gaspreis)\b/u.test(hay)) {
    return 'economy';
  }
  if (/\b(ki|künstliche intelligenz|ai|ia|intelligence artificielle|inteligencia artificial|intelligenza artificiale|inteligência artificial|claude|chatgpt|anthropic|software|chip|chips|halbleiter|hardware|apple|google|microsoft|openai|nvidia|linux|android|iphone|smartphone|cyber[\p{L}]*|ciber[\p{L}]*|hacker|ransomware|tech|technologie|tecnolog[ií]a|digital[\p{L}]*|num[eé]rique|robot(?:er|axi)?|quantencomputer|rechenzentrum|cloud|open source|datenschutz|verschlüsselung)\b/u.test(hay)) {
    return 'technology';
  }
  if (/\b(europa|europe|europäisch[\p{L}]*|europ[eé]en(?:ne)?s?|europe[oa]s?)\b/u.test(hay)) {
    return 'europe';
  }
  if (/\b(wissenschaft|science|sciences|ciencia|scienza|ci[eê]ncia|forschung|recherche|investigaci[oó]n|ricerca|pesquisa|forscher[\p{L}]*|studie|[eé]tude|estudio|studio|estudo|nasa|esa|weltraum|raumfahrt|espace|espacio|spazio|espa[cç]o|asteroid[\p{L}]*|krater|einschlagkrater|planet|mars|satellit[\p{L}]*|teleskop|klima(?:wandel|krise|schutz)?|climat|clima|energie|[eé]nergie|energ[ií]a|physik|chemie|biologie|medizin|biotech|evolution|neandertaler|homo sapiens|archäolog[\p{L}]*|fossil|genetik|impfstoff|viren|masern[\p{L}]*|gesundheitsbehörde)\b/u.test(hay)) {
    return 'science';
  }
  if (/\b(gesellschaft|soci[eé]t[eé]|sociedad|societ[aà]|sociedade|sturmwarnung|unwetter|hochwasser|erdbeben|waldbrand|großbrand|polizei|police|polic[ií]a|polizia|ermittlungen|gericht|tribunal|urteil|prozess|schule|[eé]cole|escuela|scuola|escola|bildung|kita|pflege|krankenhaus|h[oô]pital|hospital|ospedale|bahnstreik|gr[eè]ve|huelga|sciopero|greve|verbraucher|rückruf|warnung)\b/u.test(hay)) {
    return 'society';
  }
  if (/\b(kultur|culture|cultura|film|kino|cin[eé]ma|cine|serie|musik|musique|m[uú]sica|musica|album|konzert|buch|livre|libro|livro|roman|literatur|litt[eé]rature|kunst|theater|th[eé][aâ]tre|teatro|oper|op[eé]ra|museum|mus[eé]e|museo|museu|ausstellung|exposition|feuilleton|oscar|berlinale|parade|supermodel|schauspieler(?:in)?|sänger(?:in)?|regisseur(?:in)?|mode)\b/u.test(hay)) {
    return 'culture';
  }
  return undefined;
}

export function cleanAuthor(raw: string): string | undefined {
  const cleaned = stripHtml(raw)
    .replace(/^[\s\-–—,:|•/]+/, '')
    .replace(/[\s\-–—,:|•/]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : undefined;
}

export function inferCategory(
  rawCategory: unknown,
  title: string,
  summary: string,
  fallback: Exclude<NewsCategory, 'all' | 'for-you'>
): Exclude<NewsCategory, 'all' | 'for-you'> {
  const labels = asArray(rawCategory).map(value => {
    if (typeof value === 'object' && value !== null) {
      const record = value as Record<string, unknown>;
      return String(record['#text'] || record['@_term'] || '');
    }
    return String(value || '');
  });
  for (const label of labels) {
    const section = feedSections.get(label.trim().toLowerCase());
    if (section) return section;
  }
  if (/\b(?:bundespräsiden[\p{L}]*|steinmeier|afd)\b/iu.test(title)) return 'politics';
  const raw = labels.join(' ');
  const fromTitle = matchCategoryText(`${raw} ${title}`.toLowerCase());
  if (fromTitle) return fromTitle;
  const fromSummary = matchCategoryText(summary.toLowerCase());
  if (fromSummary) return fromSummary;
  return fallback;
}

export function estimateReadingTime(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(18, Math.round(words / 180) || 2));
}

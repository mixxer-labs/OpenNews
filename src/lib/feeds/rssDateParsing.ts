import { getText } from './rssHtmlUtils';

const TIMEZONE_OFFSETS: Record<string, string> = {
  CET: '+01:00',
  MEZ: '+01:00',
  CEST: '+02:00',
  MESZ: '+02:00',
  WET: '+00:00',
  WEST: '+01:00',
  UTC: '+00:00',
  GMT: '+00:00',
};

const ROMANCE_MONTHS: Record<string, number> = {
  // French
  janvier: 1, janv: 1,
  fevrier: 2, fevr: 2,
  mars: 3,
  avril: 4, avr: 4,
  mai: 5,
  juin: 6,
  juillet: 7, juil: 7,
  aout: 8,
  septembre: 9, sept: 9,
  octobre: 10, oct: 10,
  novembre: 11, nov: 11,
  decembre: 12, dec: 12,
  // Spanish
  enero: 1, ene: 1,
  febrero: 2, feb: 2,
  marzo: 3, mar: 3,
  abril: 4, abr: 4,
  mayo: 5,
  junio: 6, jun: 6,
  julio: 7, jul: 7,
  agosto: 8, ago: 8,
  septiembre: 9, setiembre: 9, sep: 9, set: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12, dic: 12,
  // Italian
  gennaio: 1, gen: 1,
  febbraio: 2,
  aprile: 4, apr: 4,
  maggio: 5, mag: 5,
  giugno: 6, giu: 6,
  luglio: 7, lug: 7,
  settembre: 9,
  ottobre: 10, ott: 10,
  dicembre: 12,
  // Portuguese
  janeiro: 1, jan: 1,
  fevereiro: 2, fev: 2,
  marco: 3,
  maio: 5,
  junho: 6,
  julho: 7,
  setembro: 9,
  outubro: 10, out: 10,
  novembro: 11,
  dezembro: 12, dez: 12,
};

function normalizeMonthToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\.$/, '');
}

function buildValidatedUtcTimestamp(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  tzRaw?: string,
): number {
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return Number.NaN;
  }
  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return Number.NaN;
  }
  const cleanedTz = tzRaw?.trim();
  let tzOffset = 'Z';
  if (cleanedTz) {
    const mapped = TIMEZONE_OFFSETS[cleanedTz.toUpperCase()];
    if (mapped) {
      tzOffset = mapped;
    } else if (/^[+-]\d{4}$/.test(cleanedTz)) {
      tzOffset = `${cleanedTz.slice(0, 3)}:${cleanedTz.slice(3)}`;
    } else {
      tzOffset = cleanedTz;
    }
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const isoCandidate = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${tzOffset}`;
  return Date.parse(isoCandidate);
}

function parseRomanceDate(raw: string): number {
  const withoutWeekday = raw.replace(/^(?:[\p{L}.]+,\s*|\p{L}+\s+(?=\d))/u, '').trim();
  const match = withoutWeekday.match(
    /^(\d{1,2})(?:er|º|°)?(?:\s+de)?\s+([\p{L}.]+)(?:\s+de)?\s+(\d{4})(?:[\s,à]+(\d{1,2})[:h](\d{2})(?::(\d{2}))?(?:\s*(CET|MEZ|CEST|MESZ|WET|WEST|UTC|GMT|[+-]\d{2}:?\d{2}))?)?$/iu,
  );
  if (!match) return Number.NaN;
  const month = ROMANCE_MONTHS[normalizeMonthToken(match[2])];
  if (!month) return Number.NaN;
  return buildValidatedUtcTimestamp(
    Number(match[3]),
    month,
    Number(match[1]),
    Number(match[4] ?? 0),
    Number(match[5] ?? 0),
    Number(match[6] ?? 0),
    match[7],
  );
}

function normalizeDateTimezone(raw: string): string {
  return raw.replace(/\b(CET|MEZ|CEST|MESZ|WET|WEST|UTC|GMT)\s*$/i, (tz) => TIMEZONE_OFFSETS[tz.trim().toUpperCase()] ?? tz);
}

function parseGermanNumericDate(raw: string): number {
  const match = raw.match(
    /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[\s,]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(CET|MEZ|CEST|MESZ|WET|WEST|UTC|GMT|[+-]\d{2}:?\d{2}))?)?$/i,
  );
  if (!match) return Number.NaN;
  return buildValidatedUtcTimestamp(
    Number(match[3]),
    Number(match[2]),
    Number(match[1]),
    Number(match[4] ?? 0),
    Number(match[5] ?? 0),
    Number(match[6] ?? 0),
    match[7],
  );
}

const FUTURE_SKEW_MS = 15 * 60_000;
const MIN_PLAUSIBLE_MS = Date.UTC(1990, 0, 1);

export function safeIsoDate(
  rawDate: unknown,
  fallbackIso = new Date().toISOString(),
  nowMs = Date.now(),
): string {
  const str = getText(rawDate).trim();
  if (!str) return fallbackIso;
  const germanParsed = parseGermanNumericDate(str);
  const romanceParsed = Number.isNaN(germanParsed) ? parseRomanceDate(str) : germanParsed;
  const parsed = Number.isNaN(romanceParsed) ? Date.parse(normalizeDateTimezone(str)) : romanceParsed;
  if (!Number.isFinite(parsed) || parsed < MIN_PLAUSIBLE_MS) return fallbackIso;
  if (Number.isFinite(nowMs) && parsed > nowMs + FUTURE_SKEW_MS) {
    return new Date(nowMs).toISOString();
  }
  return new Date(parsed).toISOString();
}

export interface FilteredCitedResult {
  text: string;
  citedSources: string[];
  droppedCount: number;
}

const CITATION_BRACKET_RE = /\[([^\]]{1,120})\]/g;

function splitStatements(rawText: string): { parts: string[]; isMultiline: boolean } {
  const trimmed = rawText.trim();
  if (!trimmed) return { parts: [], isMultiline: false };
  if (trimmed.includes('\n')) {
    return {
      parts: trimmed.split(/\r?\n+/).map(line => line.trim()).filter(Boolean),
      isMultiline: true,
    };
  }
  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
  return { parts: sentences, isMultiline: false };
}

/**
 * Keeps only statements that carry at least one `[SourceName]` citation
 * matching an allowed cluster source (case-insensitive). Drops uncited
 * statements and returns the unique matched source names plus dropped count.
 */
export function filterCitedStatements(
  rawText: string,
  allowedSources: readonly string[],
): FilteredCitedResult {
  const canonicalByLower = new Map<string, string>();
  for (const source of allowedSources) {
    const clean = source.trim();
    if (clean) canonicalByLower.set(clean.toLowerCase(), clean);
  }

  const { parts, isMultiline } = splitStatements(rawText);
  if (parts.length === 0) {
    return { text: '', citedSources: [], droppedCount: 0 };
  }

  const kept: string[] = [];
  const cited = new Set<string>();
  let droppedCount = 0;

  for (const part of parts) {
    const matchedInPart: string[] = [];
    for (const match of part.matchAll(CITATION_BRACKET_RE)) {
      const inner = match[1];
      for (const token of inner.split(/[,;/]+/)) {
        const canonical = canonicalByLower.get(token.trim().toLowerCase());
        if (canonical) {
          matchedInPart.push(canonical);
          cited.add(canonical);
        }
      }
    }
    if (matchedInPart.length > 0) {
      kept.push(part);
    } else {
      droppedCount++;
    }
  }

  return {
    text: kept.join(isMultiline ? '\n' : ' '),
    citedSources: [...cited],
    droppedCount,
  };
}

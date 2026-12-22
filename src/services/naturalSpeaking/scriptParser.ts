import { ParsedScript, PauseBoundary, PauseBoundaryKind } from './types';

/**
 * Common abbreviations ending in "." that should NOT trigger sentence pauses.
 */
const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'vs',
  'etc',
  'e.g',
  'i.e',
  'approx',
  'inc',
  'ltd',
  'co',
  'no',
  'fig',
  'ref',
]);

/** Visual spacer inserted for paragraph breaks inside the single continuous track */
export const PARAGRAPH_SPACER = '   ·   ';

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

function isClosingQuoteOrBracket(ch: string | undefined): boolean {
  return ch === '"' || ch === "'" || ch === '\u201d' || ch === '\u2019' || ch === ')' || ch === ']';
}

function isAbbreviationAt(text: string, dotIndex: number): boolean {
  // Look backwards for the word preceding the dot
  let start = dotIndex - 1;
  while (start >= 0 && /[A-Za-z.]/.test(text[start])) {
    start -= 1;
  }
  const word = text.slice(start + 1, dotIndex).toLowerCase();
  if (!word) return false;
  if (ABBREVIATIONS.has(word)) return true;
  // Single capital initial (e.g. "J. K. Rowling" or "U.S.")
  if (word.length === 1 && text[dotIndex - 1] >= 'A' && text[dotIndex - 1] <= 'Z') return true;
  // Dotted acronym pattern like "u.s" or "a.m"
  if (/^(?:[a-z]\.)+[a-z]$/.test(word)) return true;
  return false;
}

/**
 * Parses a raw script into a single-line `displayText` plus deduplicated punctuation
 * and paragraph pause boundaries mapped to exact character indices.
 *
 * Design rules:
 * - Paragraph breaks (`\n\s*\n+`) become a single `paragraph` boundary and do not stack
 *   on top of the preceding sentence's full-stop pause.
 * - Consecutive punctuation (`...`, `?!`, `!!`, `."`) collapses into ONE boundary.
 * - Commas inside numbers (`1,000`) and decimal points (`3.14`) are ignored.
 * - Common abbreviations (`Dr.`, `e.g.`, `vs.`) do not trigger false sentence breaks.
 */
export function parseScriptForSpeaking(rawScript: string): ParsedScript {
  const normalizedNewlines = rawScript.replace(/\r\n?/g, '\n').trim();
  if (!normalizedNewlines) {
    return {
      displayText: '',
      boundaries: [],
      stats: { commas: 0, semicolons: 0, fullStops: 0, paragraphs: 0 },
    };
  }

  // Split into paragraphs separated by one or more blank lines
  const paragraphs = normalizedNewlines
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 0);

  const parts: string[] = [];
  const boundaries: PauseBoundary[] = [];
  const stats = { commas: 0, semicolons: 0, fullStops: 0, paragraphs: 0 };

  let cursor = 0;

  paragraphs.forEach((paragraph, pIdx) => {
    const startOffset = cursor;
    parts.push(paragraph);
    cursor += paragraph.length;

    let i = 0;
    while (i < paragraph.length) {
      const ch = paragraph[i];

      // 1. Ellipsis or consecutive sentence terminators: ., !, ?
      if (ch === '.' || ch === '!' || ch === '?') {
        // Ignore decimal points like 3.14
        if (ch === '.' && isDigit(paragraph[i - 1]) && isDigit(paragraph[i + 1])) {
          i += 1;
          continue;
        }
        // Ignore abbreviations like Dr., e.g., vs. (only single dot, not ellipsis)
        if (
          ch === '.' &&
          paragraph[i + 1] !== '.' &&
          isAbbreviationAt(paragraph, i)
        ) {
          i += 1;
          continue;
        }

        const seqStart = i;
        while (
          i < paragraph.length &&
          (paragraph[i] === '.' || paragraph[i] === '!' || paragraph[i] === '?' || isClosingQuoteOrBracket(paragraph[i]))
        ) {
          i += 1;
        }
        // Skip trailing inline spaces check: only trigger if at end of paragraph or followed by whitespace
        const nextChar = paragraph[i];
        if (nextChar !== undefined && nextChar !== ' ') {
          continue;
        }

        // Ignore version strings / URLs like "glance.io" handled above by nextChar check
        const token = paragraph.slice(seqStart, i);
        boundaries.push({
          id: `b-${startOffset + seqStart}-fullStop`,
          kind: 'fullStop',
          charStartIndex: startOffset + seqStart,
          charEndIndex: startOffset + i,
          token,
        });
        continue;
      }

      // 2. Semicolons and colons (skip timestamps like 9:00 or URLs like https://)
      if (ch === ';' || ch === ':') {
        const nextChar = paragraph[i + 1];
        if (ch === ':' && (isDigit(paragraph[i - 1]) && isDigit(nextChar))) {
          i += 1;
          continue;
        }
        if (ch === ':' && nextChar === '/') {
          i += 1;
          continue;
        }
        if (nextChar !== undefined && nextChar !== ' ') {
          i += 1;
          continue;
        }
        const seqStart = i;
        i += 1;
        while (i < paragraph.length && (paragraph[i] === ';' || paragraph[i] === ':' || isClosingQuoteOrBracket(paragraph[i]))) {
          i += 1;
        }
        boundaries.push({
          id: `b-${startOffset + seqStart}-semicolon`,
          kind: 'semicolon',
          charStartIndex: startOffset + seqStart,
          charEndIndex: startOffset + i,
          token: paragraph.slice(seqStart, i),
        });
        continue;
      }

      // 3. Commas (skip numeric grouping like 1,000 or 20,000)
      if (ch === ',') {
        if (isDigit(paragraph[i - 1]) && isDigit(paragraph[i + 1])) {
          i += 1;
          continue;
        }
        const nextChar = paragraph[i + 1];
        if (nextChar !== undefined && nextChar !== ' ') {
          i += 1;
          continue;
        }
        const seqStart = i;
        i += 1;
        while (i < paragraph.length && (paragraph[i] === ',' || isClosingQuoteOrBracket(paragraph[i]))) {
          i += 1;
        }
        boundaries.push({
          id: `b-${startOffset + seqStart}-comma`,
          kind: 'comma',
          charStartIndex: startOffset + seqStart,
          charEndIndex: startOffset + i,
          token: paragraph.slice(seqStart, i),
        });
        continue;
      }

      i += 1;
    }

    // If another paragraph follows, replace any trailing full-stop boundary right at the
    // end of this paragraph with ONE unified paragraph breathing pause (avoids double pause).
    if (pIdx < paragraphs.length - 1) {
      const last = boundaries[boundaries.length - 1];
      if (last && last.charEndIndex >= cursor - 1 && last.kind !== 'paragraph') {
        boundaries.pop();
      }
      const spacerStart = cursor;
      parts.push(PARAGRAPH_SPACER);
      cursor += PARAGRAPH_SPACER.length;

      boundaries.push({
        id: `b-${spacerStart}-paragraph`,
        kind: 'paragraph',
        charStartIndex: spacerStart,
        charEndIndex: cursor,
        token: '\\n\\n',
      });
    }
  });

  // Deduplicate if any two boundaries somehow ended at the exact same position
  const deduped: PauseBoundary[] = [];
  for (const b of boundaries) {
    const prev = deduped[deduped.length - 1];
    if (prev && b.charStartIndex <= prev.charEndIndex + 1) {
      // Keep the stronger pause kind
      if (priorityOf(b.kind) >= priorityOf(prev.kind)) {
        deduped[deduped.length - 1] = b;
      }
      continue;
    }
    deduped.push(b);
  }

  for (const b of deduped) {
    if (b.kind === 'comma') stats.commas += 1;
    else if (b.kind === 'semicolon') stats.semicolons += 1;
    else if (b.kind === 'fullStop') stats.fullStops += 1;
    else if (b.kind === 'paragraph') stats.paragraphs += 1;
  }

  return {
    displayText: parts.join(''),
    boundaries: deduped,
    stats,
  };
}

function priorityOf(kind: PauseBoundaryKind): number {
  switch (kind) {
    case 'comma':
      return 1;
    case 'semicolon':
      return 2;
    case 'fullStop':
      return 3;
    case 'paragraph':
      return 4;
  }
}

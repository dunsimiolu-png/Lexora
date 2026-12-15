/**
 * Paste-import parsing for vocabulary words. Pure and dependency-free:
 * each non-blank line is `term <delimiter> definition [<delimiter> example]`.
 * Delimiters are tried in order — tab, pipe, spaced em dash, comma —
 * and for comma-separated lines only the first two commas split, so
 * definitions may themselves contain commas. A leading header line
 * ("term" / "definition" / "example"...) is skipped. Malformed lines
 * are reported with line numbers; valid lines still import.
 */

export interface ImportRow {
  term: string;
  definition: string;
  exampleSentence: string;
}

export interface ImportParseResult {
  rows: ImportRow[];
  /** Lines that could not be used (missing term or definition). */
  errors: { line: number; reason: string }[];
  /** Blank lines skipped silently. */
  blankLines: number;
}

const DELIMITERS = ['\t', '|', ' — ', ','] as const;

function splitLine(line: string): string[] | null {
  for (const delimiter of DELIMITERS) {
    if (!line.includes(delimiter)) continue;
    if (delimiter === ',') {
      const first = line.indexOf(',');
      const second = line.indexOf(',', first + 1);
      if (second === -1) return [line.slice(0, first), line.slice(first + 1)];
      return [line.slice(0, first), line.slice(first + 1, second), line.slice(second + 1)];
    }
    return line.split(delimiter).map((part) => part.trim());
  }
  return null;
}

const HEADER_WORDS = new Set(['term', 'word', 'definition', 'example', 'example sentence']);

function isHeaderLine(parts: string[]): boolean {
  return parts.every((part) => HEADER_WORDS.has(part.trim().toLowerCase().replace(/s$/, '')));
}

/** Split pasted text into lines (1-based numbers preserved by callers). */
function toContentLines(text: string): { line: number; text: string }[] {
  const lines = text.split(/\r?\n/);
  // A trailing newline does not create an extra blank line.
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.map((raw, index) => ({ line: index + 1, text: raw.trim() }));
}

export interface BareTerm {
  line: number;
  term: string;
}

/**
 * Lines that are a bare word/phrase with no separator — candidates for
 * AI definition filling. Blank lines and a lone header word are not
 * terms. Order and duplicates are preserved; callers dedupe.
 */
export function findBareTerms(text: string): BareTerm[] {
  const terms: BareTerm[] = [];
  for (const { line, text: trimmed } of toContentLines(text)) {
    if (trimmed === '' || splitLine(trimmed) !== null) continue;
    // A bare TERM is word/phrase-sized; long separator-less lines are
    // malformed sentences, not words to generate definitions for.
    if (trimmed.length > 40) continue;
    if (HEADER_WORDS.has(trimmed.toLowerCase().replace(/s$/, ''))) continue;
    terms.push({ line, term: trimmed });
  }
  return terms;
}

export function parseImportText(text: string): ImportParseResult {
  const rows: ImportRow[] = [];
  const errors: { line: number; reason: string }[] = [];
  let blankLines = 0;
  let firstContentSeen = false;

  toContentLines(text).forEach(({ line: lineNumber, text: line }) => {
    const index = lineNumber - 1;
    if (line === '') {
      blankLines += 1;
      return;
    }
    const parts = splitLine(line)?.map((part) => part.trim()) ?? null;
    if (!firstContentSeen) {
      firstContentSeen = true;
      if (parts && isHeaderLine(parts)) return; // column header, not a word
    }
    if (!parts) {
      errors.push({ line: index + 1, reason: 'No separator — use a tab, “|”, “ — ” or comma between word and definition.' });
      return;
    }
    const [term = '', definition = '', exampleSentence = ''] = parts;
    if (term === '' || definition === '') {
      errors.push({ line: index + 1, reason: 'Both a word and a definition are required.' });
      return;
    }
    rows.push({ term, definition, exampleSentence: parts.slice(2).join(' ').trim() || exampleSentence });
  });

  return { rows, errors, blankLines };
}

const normalize = (value: string) => value.trim().toLowerCase();

/**
 * Split parsed rows into importable words vs duplicates. A row is a
 * duplicate when its term already exists in the library or appeared
 * earlier in the same paste (case-insensitive).
 */
export function dedupeImportRows(
  rows: ImportRow[],
  existingTerms: Iterable<string>,
): { toImport: ImportRow[]; duplicates: ImportRow[] } {
  const seen = new Set(Array.from(existingTerms, normalize));
  const toImport: ImportRow[] = [];
  const duplicates: ImportRow[] = [];
  for (const row of rows) {
    const key = normalize(row.term);
    if (seen.has(key)) {
      duplicates.push(row);
    } else {
      seen.add(key);
      toImport.push(row);
    }
  }
  return { toImport, duplicates };
}

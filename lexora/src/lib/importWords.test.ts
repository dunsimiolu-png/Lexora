import { describe, expect, it } from 'vitest';
import { dedupeImportRows, findBareTerms, parseImportText } from './importWords';

/**
 * Import parsing: delimiters, headers, malformed lines and de-duplication.
 * Imported rows become new words, so silent corruption here would land
 * straight in the user's library.
 */

describe('parseImportText', () => {
  it('parses tab, pipe, em-dash and comma formats', () => {
    const text = [
      'ephemeral\tlasting a very short time\tBeauty is ephemeral.',
      'meticulous | very careful and precise',
      'succinct — briefly and clearly expressed',
      'candour, frankness in speech, She spoke with candour.',
    ].join('\n');
    const { rows, errors } = parseImportText(text);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toEqual({
      term: 'ephemeral',
      definition: 'lasting a very short time',
      exampleSentence: 'Beauty is ephemeral.',
    });
    expect(rows[1].definition).toBe('very careful and precise');
    expect(rows[2].term).toBe('succinct');
    expect(rows[3]).toEqual({
      term: 'candour',
      definition: 'frankness in speech',
      exampleSentence: 'She spoke with candour.',
    });
  });

  it('keeps extra commas inside the definition', () => {
    const { rows } = parseImportText('resolute, unwavering, firmly decided, He stayed resolute.');
    // first comma splits term, second comma splits definition/example
    expect(rows[0].term).toBe('resolute');
    expect(rows[0].definition).toBe('unwavering');
  });

  it('skips a header row and blank lines', () => {
    const { rows, blankLines, errors } = parseImportText('term,definition,example\n\nnuance, a subtle difference\n');
    expect(rows.map((r) => r.term)).toEqual(['nuance']);
    expect(blankLines).toBe(1);
    expect(errors).toEqual([]);
  });

  it('reports malformed lines with numbers and keeps the valid ones', () => {
    const text = 'no separator here\n, definition without term\nword2 - a definition with a plain hyphen is not a supported separator';
    const { rows, errors } = parseImportText(text);
    expect(rows).toEqual([]);
    expect(errors.map((e) => e.line)).toEqual([1, 2, 3]);
  });

  it('handles CRLF and surrounding whitespace', () => {
    const { rows } = parseImportText('  lucid , clear and easy to understand  \r\nalso | text');
    expect(rows[0]).toMatchObject({ term: 'lucid', definition: 'clear and easy to understand' });
    expect(rows[1].term).toBe('also');
  });
});

describe('dedupeImportRows', () => {
  it('drops duplicates against the library and within the paste (case-insensitive)', () => {
    const rows = [
      { term: 'Nuance', definition: 'a', exampleSentence: '' },
      { term: 'nuance', definition: 'b', exampleSentence: '' },
      { term: 'new-word', definition: 'c', exampleSentence: '' },
    ];
    const { toImport, duplicates } = dedupeImportRows(rows, ['nuance']);
    expect(toImport.map((r) => r.term)).toEqual(['new-word']);
    expect(duplicates).toHaveLength(2);
  });
});

describe('findBareTerms', () => {
  it('finds separator-less lines with 1-based numbers, skipping the rest', () => {
    const text = 'ephemeral\nlucid — clear\n\nserendipity\nword, a definition\nTerm';
    expect(findBareTerms(text)).toEqual([
      { line: 1, term: 'ephemeral' },
      { line: 4, term: 'serendipity' },
    ]);
  });

  it('ignores long malformed sentences and trailing newlines', () => {
    const text = 'word2 - a definition with a plain hyphen is not a supported separator\nnuance\n';
    expect(findBareTerms(text)).toEqual([{ line: 2, term: 'nuance' }]);
  });
});

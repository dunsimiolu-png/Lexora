import { describe, expect, it } from 'vitest';
import { blankTerm } from './blankTerm';

describe('blankTerm', () => {
  it('blanks the term wherever it appears, case-insensitively', () => {
    expect(blankTerm('Serendipity brought her luck.', 'serendipity')).toBe('______ brought her luck.');
    expect(blankTerm('pure serendipity indeed', 'Serendipity')).toBe('pure ______ indeed');
  });

  it('blanks inflected forms that start with the term', () => {
    expect(blankTerm('An ephemeral beauty, ephemerally lovely.', 'ephemeral')).toBe('An ______ beauty, ______ lovely.');
    expect(blankTerm('She runs every morning.', 'run')).toBe('She ______ every morning.');
  });

  it('supports multi-word phrases', () => {
    expect(blankTerm('By the way, listen.', 'by the way')).toBe('______, listen.');
  });

  it('escapes regex specials in the term', () => {
    expect(blankTerm('It costs $5.00 exactly.', '$5.00')).toBe('It costs ______ exactly.');
  });

  it('leaves text unchanged for empty inputs and absent terms', () => {
    expect(blankTerm('Nothing to hide.', '')).toBe('Nothing to hide.');
    expect(blankTerm('', 'word')).toBe('');
    expect(blankTerm('No match here.', 'absent')).toBe('No match here.');
  });
});

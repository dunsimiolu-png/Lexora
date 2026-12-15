import { describe, expect, it } from 'vitest';
import { getFeaturedWord, getVocabularyStats } from './mockVocabulary';
import { createReviewSchedule } from '../lib/reviewScheduler';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Featured-word + stats edge cases: the helpers must never throw on
 * live user data (words get deleted; libraries get emptied).
 */

function word(id: string): VocabularyWord {
  return {
    id,
    term: id,
    phonetic: '',
    partOfSpeech: 'noun',
    definition: 'A definition.',
    exampleSentence: '',
    synonyms: [],
    collocations: [],
    collectionId: 'c1',
    addedAt: '2026-01-01',
    schedule: createReviewSchedule(),
  };
}

describe('getFeaturedWord', () => {
  const words = [word('alpha'), word('beta'), word('gamma')];

  it('returns undefined for an empty library instead of throwing', () => {
    expect(getFeaturedWord([], new Date(2026, 0, 1))).toBeUndefined();
  });

  it('works when any particular word (e.g. the old featured one) is absent', () => {
    expect(words.some((w) => w.id === 'equivocal')).toBe(false);
    expect(getFeaturedWord(words, new Date(2026, 0, 1))).toBeDefined();
  });

  it('is stable within a day and rotates across days', () => {
    const morning = getFeaturedWord(words, new Date(2026, 0, 1, 8));
    const evening = getFeaturedWord(words, new Date(2026, 0, 1, 22));
    expect(evening?.id).toBe(morning?.id);
    const picks = new Set(
      Array.from({ length: 7 }, (_, i) => getFeaturedWord(words, new Date(2026, 0, 1 + i))?.id),
    );
    expect(picks.size).toBeGreaterThan(1);
  });
});

describe('getVocabularyStats with no words', () => {
  it('returns zeroes, never NaN', () => {
    const stats = getVocabularyStats([], new Date(2026, 0, 1));
    expect(stats.totalWords).toBe(0);
    expect(stats.masteredRate).toBe(0);
    expect(stats.averageMastery).toBe(0);
    expect(stats.sessionCount).toBe(0);
  });
});

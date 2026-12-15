import { describe, expect, it } from 'vitest';
import {
  blankOutSentence,
  buildMultipleChoice,
  buildSentenceTiles,
  checkSentenceOrder,
  checkTypedAnswer,
  normalizeAnswer,
  pickPracticeWords,
} from './practice';

/** Deterministic PRNG (mulberry32) so shuffles are reproducible in tests. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
import { createReviewSchedule } from './reviewScheduler';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Practice-helper tests with deterministic RNGs: multiple-choice
 * construction, sentence blanking (incl. inflections), and forgiving
 * typed-answer matching.
 */

function makeWord(id: string, term: string, exampleSentence: string): VocabularyWord {
  return {
    id,
    term,
    phonetic: '',
    partOfSpeech: 'noun',
    definition: `Definition of ${term}.`,
    exampleSentence,
    synonyms: [],
    collocations: [],
    collectionId: 'c1',
    addedAt: '2026-01-01',
    schedule: createReviewSchedule(),
  };
}

const pool = [
  makeWord('a', 'advocate', 'She will advocate for reform.'),
  makeWord('b', 'perspicacious', 'A perspicacious reader notices details.'),
  makeWord('c', 'laconic', 'His laconic reply ended the debate.'),
  makeWord('d', 'meticulous', 'Meticulous notes filled the margins.'),
  makeWord('e', 'pragmatic', 'A pragmatic approach won support.'),
];

const linearRng = () => {
  let seed = 0;
  return () => {
    seed = (seed + 7) % 13;
    return seed / 13;
  };
};

describe('buildMultipleChoice', () => {
  it('includes the answer exactly once with the requested option count', () => {
    const choice = buildMultipleChoice(pool[0], pool, 4, linearRng());
    expect(choice.options).toHaveLength(4);
    expect(choice.options.filter((term) => term === 'advocate')).toHaveLength(1);
    expect(choice.options[choice.answerIndex]).toBe('advocate');
  });

  it('degrades gracefully with a small pool', () => {
    const choice = buildMultipleChoice(pool[0], pool.slice(0, 2), 4, linearRng());
    expect(choice.options).toHaveLength(2);
    expect(choice.options[choice.answerIndex]).toBe('advocate');
  });
});

describe('pickPracticeWords', () => {
  it('returns distinct words up to the requested count', () => {
    const picked = pickPracticeWords(pool, 3, linearRng());
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((word) => word.id)).size).toBe(3);
    expect(pickPracticeWords(pool, 99, linearRng())).toHaveLength(pool.length);
  });
});

describe('blankOutSentence', () => {
  it('blanks the term case-insensitively', () => {
    expect(blankOutSentence('She will ADVOCATE for reform.', 'advocate')).toEqual({
      masked: 'She will ____ for reform.',
      found: true,
    });
  });

  it('matches a simple plural inflection', () => {
    expect(blankOutSentence('Many advocates attended.', 'advocate').found).toBe(true);
  });

  it('reports not-found when the sentence lacks the term', () => {
    expect(blankOutSentence('Nothing relevant here.', 'advocate')).toEqual({
      masked: 'Nothing relevant here.',
      found: false,
    });
  });
});

describe('sentence building', () => {
  const rng = mulberry32(7);

  it('tiles every token once, out of answer order', () => {
    const built = buildSentenceTiles('The committee reached a resolute decision.', rng);
    expect(built).not.toBeNull();
    expect(built!.tiles.map((t) => t.id).sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(built!.tiles.map((t) => t.id)).not.toEqual(built!.answerIds);
    expect(built!.answerIds).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('judges ordering by tile identity (repeated words stay distinct)', () => {
    const built = buildSentenceTiles('The cat chased the cat.', rng)!;
    const byId = new Map(built.tiles.map((tile) => [tile.id, tile.text]));
    expect([0, 1, 2, 3, 4].map((id) => byId.get(id))).toEqual(['The', 'cat', 'chased', 'the', 'cat.']);
    expect(checkSentenceOrder([0, 1, 2, 3, 4], built.answerIds)).toBe(true);
    expect(checkSentenceOrder([0, 1, 2, 4, 3], built.answerIds)).toBe(false);
    expect(checkSentenceOrder([0, 1], built.answerIds)).toBe(false);
  });

  it('returns null for sentences too short to order', () => {
    expect(buildSentenceTiles('Hello.', rng)).toBeNull();
    expect(buildSentenceTiles('', rng)).toBeNull();
  });
});

describe('typed answers', () => {
  it('normalises case, spacing and punctuation', () => {
    expect(normalizeAnswer('  Advocate. ')).toBe('advocate');
    expect(checkTypedAnswer('ADVOCATE', 'advocate')).toBe(true);
    expect(checkTypedAnswer(' advocate ', 'advocate')).toBe(true);
    expect(checkTypedAnswer('advocates', 'advocate')).toBe(false);
  });
});

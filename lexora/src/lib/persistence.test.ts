import { describe, expect, it } from 'vitest';
import {
  loadState,
  parseState,
  saveState,
  serializeState,
  streakFromLog,
  type PersistedState,
} from './persistence';
import { createReviewSchedule } from './reviewScheduler';
import type { ReviewLogEntry } from '../types/review';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Local-persistence tests: round-trip fidelity, fail-safe parsing
 * (malformed/version-mismatched/invariant-breaking records fall back
 * to seeds rather than crashing), and streak derivation from the log.
 */

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    map,
  };
}

const word: VocabularyWord = {
  id: 'w1',
  term: 'test',
  phonetic: '/test/',
  partOfSpeech: 'noun',
  definition: 'A procedure.',
  exampleSentence: 'This is a test.',
  synonyms: [],
  collocations: [],
  collectionId: 'c1',
  addedAt: '2026-01-01',
  schedule: createReviewSchedule(),
};

const state: PersistedState = {
  version: 1,
  words: [word],
  collections: [{ id: 'c1', name: 'C', shortName: 'C', description: '' }],
  reviewLog: [],
};

describe('persistence round-trip', () => {
  it('serialises and parses back to an equal state', () => {
    expect(parseState(serializeState(state))).toEqual(state);
  });

  it('saves and loads through a storage adapter', () => {
    const storage = fakeStorage();
    expect(saveState(state, storage)).toBe(true);
    expect(loadState(storage)).toEqual(state);
  });
});

describe('parseState fallbacks', () => {
  it('returns null for missing or malformed input', () => {
    expect(parseState(null)).toBeNull();
    expect(parseState('not json')).toBeNull();
    expect(parseState('{"version":99}')).toBeNull();
    expect(parseState('{"version":1,"words":[]}')).toBeNull();
  });

  it('rejects schedules that violate scheduler invariants', () => {
    const corrupt: PersistedState = {
      ...state,
      words: [
        { ...word, schedule: { ...word.schedule, state: 'review', intervalDays: 0 } },
      ] as VocabularyWord[],
    };
    expect(parseState(serializeState(corrupt))).toBeNull();
  });
});

describe('streakFromLog', () => {
  const entry = (reviewedAt: string): ReviewLogEntry => ({
    id: reviewedAt,
    wordId: 'w1',
    reviewedAt,
    rating: 'good',
    stateBefore: 'review',
    stateAfter: 'review',
    intervalBeforeDays: 1,
    intervalAfterDays: 2,
    easeBefore: 2.5,
    easeAfter: 2.5,
    dueAtBefore: null,
    dueAtAfter: null,
  });
  const now = new Date('2026-01-10T12:00:00.000Z');

  it('counts consecutive days ending today', () => {
    const log = [
      entry('2026-01-10T09:00:00.000Z'),
      entry('2026-01-09T09:00:00.000Z'),
      entry('2026-01-08T09:00:00.000Z'),
      entry('2026-01-05T09:00:00.000Z'),
    ];
    expect(streakFromLog(log, now)).toBe(3);
  });

  it('still counts when today is empty but yesterday is not', () => {
    expect(streakFromLog([entry('2026-01-09T09:00:00.000Z')], now)).toBe(1);
  });

  it('returns 0 for an empty log or a gap', () => {
    expect(streakFromLog([], now)).toBe(0);
    expect(streakFromLog([entry('2026-01-05T09:00:00.000Z')], now)).toBe(0);
  });
});

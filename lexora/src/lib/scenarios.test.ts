import { describe, expect, it } from 'vitest';
import { createReviewSchedule } from './reviewScheduler';
import {
  clearScenarioCache,
  loadScenarioCache,
  saveScenarioCache,
  scenariosFingerprint,
  SCENARIO_CACHE_KEY,
} from './scenarios';
import type { Collection, PracticeScenario, VocabularyWord } from '../types/vocabulary';

function makeWord(id: string, term: string, collectionId = 'c1'): VocabularyWord {
  return {
    id,
    term,
    phonetic: '',
    partOfSpeech: 'noun',
    definition: `Definition of ${term}.`,
    exampleSentence: `An example with ${term}.`,
    synonyms: [],
    collocations: [],
    collectionId,
    addedAt: '2026-01-01',
    schedule: createReviewSchedule(),
  };
}

const collections: Collection[] = [
  { id: 'c1', name: 'One', shortName: 'One', description: '' },
  { id: 'c2', name: 'Two', shortName: 'Two', description: '' },
];

function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    key: (index: number) => [...map.keys()][index] ?? null,
  };
}

describe('scenariosFingerprint', () => {
  it('is stable regardless of word order', () => {
    const a = makeWord('a', 'alpha');
    const b = makeWord('b', 'beta', 'c2');
    expect(scenariosFingerprint([a, b], collections)).toBe(scenariosFingerprint([b, a], collections));
  });

  it('changes when a word is added, renamed, or a collection changes', () => {
    const a = makeWord('a', 'alpha');
    const base = scenariosFingerprint([a], collections);
    expect(scenariosFingerprint([a, makeWord('b', 'beta')], collections)).not.toBe(base);
    expect(scenariosFingerprint([makeWord('a', 'renamed')], collections)).not.toBe(base);
    expect(scenariosFingerprint([a], collections.slice(0, 1))).not.toBe(base);
  });

  it('handles the empty fresh-start library', () => {
    expect(scenariosFingerprint([], collections)).toBe(scenariosFingerprint([], collections));
    expect(scenariosFingerprint([], [])).not.toBe(scenariosFingerprint([], collections));
  });
});

describe('scenario cache', () => {
  const scenario: PracticeScenario = {
    id: 's1',
    kind: 'scenario-quiz',
    title: 'Test',
    description: 'A test scenario.',
    estimatedMinutes: 5,
  };

  it('round-trips through storage', () => {
    const storage = fakeStorage();
    expect(saveScenarioCache({ scenarios: [scenario], fingerprint: 'abc' }, storage)).toBe(true);
    expect(loadScenarioCache(storage)).toEqual({ scenarios: [scenario], fingerprint: 'abc' });
    clearScenarioCache(storage);
    expect(storage.getItem(SCENARIO_CACHE_KEY)).toBeNull();
    expect(loadScenarioCache(storage)).toBeNull();
  });

  it('rejects malformed cache content', () => {
    const storage = fakeStorage();
    storage.setItem(SCENARIO_CACHE_KEY, JSON.stringify({ scenarios: [{ nope: true }], fingerprint: 'x' }));
    expect(loadScenarioCache(storage)).toBeNull();
    storage.setItem(SCENARIO_CACHE_KEY, 'not json');
    expect(loadScenarioCache(storage)).toBeNull();
  });
});

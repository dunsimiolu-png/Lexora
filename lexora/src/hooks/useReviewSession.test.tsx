// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { useCallback, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReviewSession, type ReviewHandler } from './useReviewSession';
import { applyRating, createReviewSchedule } from '../lib/reviewScheduler';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Session-hook tests (jsdom). A tiny harness mirrors App's wiring:
 * words in state, ratings applied through the pure scheduler. Covers
 * queue targeting, Again-hold + rejoin after the 10-minute step,
 * completion stats, and the keyboard rating path.
 */

const T0 = new Date('2026-01-01T12:00:00.000Z');
const MINUTE = 60_000;

function makeWord(id: string, overrides: Partial<VocabularyWord> = {}): VocabularyWord {
  return {
    id,
    term: id,
    phonetic: '',
    partOfSpeech: 'noun',
    definition: `Definition of ${id}.`,
    exampleSentence: `An example with ${id}.`,
    synonyms: [],
    collocations: [],
    collectionId: 'c1',
    addedAt: '2026-01-01',
    schedule: createReviewSchedule(),
    ...overrides,
  };
}

const dueReview = makeWord('due-word', {
  schedule: createReviewSchedule({
    state: 'review',
    dueAt: '2026-01-01T11:00:00.000Z',
    intervalDays: 3,
    repetitions: 2,
  }),
});
const newWord = makeWord('new-word');
const futureWord = makeWord('future-word', {
  schedule: createReviewSchedule({
    state: 'review',
    dueAt: '2026-02-01T00:00:00.000Z',
    intervalDays: 30,
    repetitions: 5,
  }),
});

function useHarness(initial: VocabularyWord[]) {
  const [words, setWords] = useState(initial);
  const onReview = useCallback<ReviewHandler>(
    (wordId, rating, now) => {
      const word = words.find((candidate) => candidate.id === wordId);
      if (!word) return undefined;
      const outcome = applyRating(wordId, word.schedule, rating, now);
      setWords((previous) =>
        previous.map((candidate) =>
          candidate.id === wordId ? { ...candidate, schedule: outcome.schedule } : candidate,
        ),
      );
      return outcome;
    },
    [words],
  );
  const session = useReviewSession(words, onReview);
  return { session, words };
}

describe('useReviewSession', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('targets due and new cards only, due first', () => {
    const { result } = renderHook(() => useHarness([newWord, dueReview, futureWord]));
    expect(result.current.session.stats.targetedCount).toBe(2);
    expect(result.current.session.currentWord?.id).toBe('due-word');
  });

  it('Again holds the card without completing it', () => {
    const { result } = renderHook(() => useHarness([dueReview, newWord]));
    act(() => result.current.session.showAnswer());
    act(() => result.current.session.rate('again'));
    expect(result.current.session.stats.attemptCount).toBe(1);
    expect(result.current.session.stats.completedCount).toBe(0);
    expect(result.current.session.heldCards.map((card) => card.wordId)).toEqual(['due-word']);
    expect(result.current.session.currentWord?.id).toBe('new-word');
  });

  it('a held card rejoins once its 10-minute step is due', () => {
    const { result } = renderHook(() => useHarness([dueReview, newWord]));
    act(() => result.current.session.showAnswer());
    act(() => result.current.session.rate('again'));
    // Jump past the learning step, then finish the other card.
    vi.setSystemTime(new Date(T0.getTime() + 11 * MINUTE));
    act(() => result.current.session.showAnswer());
    act(() => result.current.session.rate('good'));
    expect(result.current.session.currentWord?.id).toBe('due-word');
    expect(result.current.session.isComplete).toBe(false);
    expect(result.current.session.heldCards).toHaveLength(0);
  });

  it('Good on a new word completes it and counts it as learned', () => {
    const { result } = renderHook(() => useHarness([newWord]));
    act(() => result.current.session.showAnswer());
    act(() => result.current.session.rate('good'));
    expect(result.current.session.isComplete).toBe(true);
    expect(result.current.session.stats.newLearnedCount).toBe(1);
    expect(result.current.session.stats.firstAttemptRecallRate).toBe(1);
  });

  it('keyboard: Space reveals and 3 rates Good after reveal', () => {
    const { result } = renderHook(() => useHarness([newWord]));
    const press = (key: string) =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    act(() => press('3'));
    expect(result.current.session.stats.attemptCount).toBe(0); // not revealed yet
    act(() => press(' '));
    expect(result.current.session.revealed).toBe(true);
    act(() => press('3'));
    expect(result.current.session.stats.attemptCount).toBe(1);
    expect(result.current.session.isComplete).toBe(true);
  });
});

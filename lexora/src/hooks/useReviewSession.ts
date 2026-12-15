import { useCallback, useEffect, useState } from 'react';
import {
  buildReviewQueue,
  formatIntervalLabel,
  getMasteryPercent,
  isDue,
} from '../lib/reviewScheduler';
import { RATING_BY_KEY } from '../lib/reviewRatings';
import type { CardState, ReviewOutcome, ReviewRating, ReviewSchedule } from '../types/review';
import type { VocabularyWord } from '../types/vocabulary';

/** One rating given during this session (attempts, incl. Again repeats). */
export interface SessionAttempt {
  wordId: string;
  term: string;
  rating: ReviewRating;
  reviewedAt: string;
  stateBefore: CardState;
  /** Schedule snapshot before this rating — restored by undo. */
  scheduleBefore: ReviewSchedule;
  nextIntervalLabel: string;
  masteryBefore: number;
  masteryAfter: number;
}

/** A card held on a future 10-minute learning step. */
export interface HeldCard {
  wordId: string;
  term: string;
  dueAt: string;
}

export interface SessionStats {
  startedAt: string;
  endedAt: string | null;
  targetedCount: number;
  completedCount: number;
  reviewedCount: number;
  attemptCount: number;
  /** Unique words passed on their first attempt / unique words seen. */
  firstAttemptRecallRate: number | null;
  /** Pass ratings (Hard/Good/Easy) / total attempts. */
  passRate: number | null;
  newLearnedCount: number;
  lapseCount: number;
  maturedCount: number;
}

export type ReviewHandler = (
  wordId: string,
  rating: ReviewRating,
  now: Date,
) => ReviewOutcome | undefined;

/** Restore a word's schedule to its pre-rating snapshot (undo). */
export type UndoReviewHandler = (wordId: string, scheduleBefore: ReviewSchedule) => void;

/**
 * Session state machine for the flashcard review (Phase 6).
 *
 * - Targeted cards are snapshotted once at session start (due first, then
 *   new). Progress counts *unique completed* cards against that set;
 *   attempts are tracked separately.
 * - Again never completes a card: it moves to the held set on a
 *   10-minute step and is only re-inserted once that step is due
 *   (checked at each rating transition). If no displayable cards remain,
 *   the session completes with the held cards reported as still pending.
 * - Hard/Good/Easy complete the unique card (once, however many Again
 *   attempts preceded them).
 */
export function useReviewSession(
  words: VocabularyWord[],
  onReview: ReviewHandler,
  onUndoReview?: UndoReviewHandler,
) {
  const [startedAt] = useState(() => new Date());
  const [initialQueue] = useState(() => buildReviewQueue(words, startedAt));
  const [activeIds, setActiveIds] = useState<string[]>(() => initialQueue.map((i) => i.wordId));
  const [heldIds, setHeldIds] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [attempts, setAttempts] = useState<SessionAttempt[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  const targetedCount = initialQueue.length;
  const currentWord = words.find((word) => word.id === activeIds[0]);
  const isComplete = activeIds.length === 0 && targetedCount > 0;

  const showAnswer = useCallback(() => setRevealed(true), []);

  const rate = useCallback(
    (rating: ReviewRating) => {
      if (!currentWord) return;
      const now = new Date();
      const outcome = onReview(currentWord.id, rating, now);
      if (!outcome) return;

      setAttempts((previous) => [
        ...previous,
        {
          wordId: currentWord.id,
          term: currentWord.term,
          rating,
          reviewedAt: now.toISOString(),
          stateBefore: currentWord.schedule.state,
          scheduleBefore: { ...currentWord.schedule },
          nextIntervalLabel: outcome.schedule.dueAt
            ? formatIntervalLabel(Date.parse(outcome.schedule.dueAt) - now.getTime())
            : '—',
          masteryBefore: getMasteryPercent(currentWord.schedule),
          masteryAfter: getMasteryPercent(outcome.schedule),
        },
      ]);

      // Re-evaluate held learning steps at this transition: any whose
      // step time has arrived rejoins the active queue (at the end).
      const dueHeld = heldIds.filter((id) => {
        const held = words.find((word) => word.id === id);
        return held !== undefined && isDue(held.schedule, now);
      });
      const stillHeld = heldIds.filter((id) => !dueHeld.includes(id));

      setActiveIds([...activeIds.slice(1), ...dueHeld]);
      setHeldIds(rating === 'again' ? [...stillHeld, currentWord.id] : stillHeld);
      if (rating !== 'again') {
        setCompletedIds((previous) =>
          previous.includes(currentWord.id) ? previous : [...previous, currentWord.id],
        );
      }
      setRevealed(false);
    },
    [activeIds, currentWord, heldIds, onReview, words],
  );

  /**
   * Undo the most recent rating: restore the word's pre-rating schedule
   * (via the App handler, which also pops the log entry) and put the
   * card back at the front of the active queue as unrevealed.
   */
  const undoLast = useCallback(() => {
    const lastAttempt = attempts[attempts.length - 1];
    if (!lastAttempt) return;
    onUndoReview?.(lastAttempt.wordId, lastAttempt.scheduleBefore);
    setAttempts((previous) => previous.slice(0, -1));
    setHeldIds((previous) => previous.filter((id) => id !== lastAttempt.wordId));
    if (lastAttempt.rating !== 'again') {
      setCompletedIds((previous) => previous.filter((id) => id !== lastAttempt.wordId));
    }
    setActiveIds((previous) => [
      lastAttempt.wordId,
      ...previous.filter((id) => id !== lastAttempt.wordId),
    ]);
    setRevealed(false);
  }, [attempts, onUndoReview]);

  // Keyboard: Space shows the answer; 1–4 rate it; Ctrl/Cmd+Z undoes the
  // last rating. Native button activation is left alone when focus is
  // on a button.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const targetElement = event.target as HTMLElement | null;
      const typingTarget =
        targetElement &&
        (targetElement.tagName === 'INPUT' ||
          targetElement.tagName === 'TEXTAREA' ||
          targetElement.tagName === 'SELECT' ||
          targetElement.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !typingTarget) {
        event.preventDefault();
        undoLast();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!revealed) {
        if (
          (event.key === ' ' || event.key === 'Enter') &&
          !(target instanceof Element && target.closest('button'))
        ) {
          event.preventDefault();
          showAnswer();
        }
        return;
      }
      const rating = RATING_BY_KEY[event.key];
      if (rating) rate(rating);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [revealed, rate, showAnswer, undoLast]);

  const heldCards: HeldCard[] = heldIds.flatMap((id) => {
    const word = words.find((candidate) => candidate.id === id);
    return word && word.schedule.dueAt
      ? [{ wordId: id, term: word.term, dueAt: word.schedule.dueAt }]
      : [];
  });

  const reviewedIds = new Set(attempts.map((attempt) => attempt.wordId));
  const firstAttempts = new Map<string, SessionAttempt>();
  for (const attempt of attempts) {
    if (!firstAttempts.has(attempt.wordId)) firstAttempts.set(attempt.wordId, attempt);
  }
  const firstPassCount = [...firstAttempts.values()].filter(
    (attempt) => attempt.rating !== 'again',
  ).length;
  const passCount = attempts.filter((attempt) => attempt.rating !== 'again').length;
  const sourceById = new Map(initialQueue.map((item) => [item.wordId, item.source]));

  const stats: SessionStats = {
    startedAt: startedAt.toISOString(),
    endedAt: attempts.length > 0 ? attempts[attempts.length - 1].reviewedAt : null,
    targetedCount,
    completedCount: completedIds.length,
    reviewedCount: reviewedIds.size,
    attemptCount: attempts.length,
    firstAttemptRecallRate:
      firstAttempts.size === 0 ? null : firstPassCount / firstAttempts.size,
    passRate: attempts.length === 0 ? null : passCount / attempts.length,
    newLearnedCount: completedIds.filter((id) => sourceById.get(id) === 'new').length,
    lapseCount: attempts.filter(
      (attempt) =>
        attempt.rating === 'again' &&
        (attempt.stateBefore === 'review' || attempt.stateBefore === 'relearning'),
    ).length,
    maturedCount: new Set(
      attempts
        .filter((attempt) => attempt.masteryBefore < 80 && attempt.masteryAfter >= 80)
        .map((attempt) => attempt.wordId),
    ).size,
  };

  return {
    currentWord,
    revealed,
    showAnswer,
    rate,
    undoLast,
    canUndo: attempts.length > 0,
    isComplete,
    attempts,
    heldCards,
    stats,
  };
}

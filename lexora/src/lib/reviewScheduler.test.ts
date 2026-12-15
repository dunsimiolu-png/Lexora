import { describe, expect, it } from 'vitest';
import {
  applyRating,
  buildReviewQueue,
  createReviewSchedule,
  formatIntervalLabel,
  getCardStatus,
  getMasteryPercent,
  isDue,
  previewRatings,
} from './reviewScheduler';
import type { ReviewRating, ReviewSchedule } from '../types/review';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Scheduler tests (Phase 6). Every case uses the same injected `now`, so
 * intervals, due dates and ease changes are exact — this is why the pure
 * scheduler takes `now` as a parameter instead of reading the clock.
 */

const NOW = new Date('2026-01-01T12:00:00.000Z');
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs).toISOString();

function fixture(overrides: Partial<ReviewSchedule>): ReviewSchedule {
  return createReviewSchedule({
    lastReviewedAt: at(-DAY),
    reviewCount: 1,
    ...overrides,
  });
}

const newCard = () => createReviewSchedule();
const learningCard = () =>
  fixture({
    state: 'learning',
    dueAt: at(-10 * MINUTE),
    intervalDays: 0,
    easeFactor: 2.35,
    repetitions: 0,
    lapses: 0,
    reviewCount: 2,
  });
const reviewCard = () =>
  fixture({
    state: 'review',
    dueAt: at(-DAY),
    intervalDays: 6,
    easeFactor: 2.4,
    repetitions: 3,
    lapses: 1,
    reviewCount: 4,
  });
const relearningCard = () =>
  fixture({
    state: 'relearning',
    dueAt: at(-10 * MINUTE),
    intervalDays: 6,
    easeFactor: 2.2,
    repetitions: 0,
    lapses: 2,
    reviewCount: 6,
  });

function dueIn(schedule: ReviewSchedule): number {
  if (schedule.dueAt === null) throw new Error('expected a dueAt');
  return Date.parse(schedule.dueAt) - NOW.getTime();
}

describe('new cards', () => {
  it('Again enters learning on a 10-minute step', () => {
    const { schedule } = applyRating('w', newCard(), 'again', NOW);
    expect(schedule.state).toBe('learning');
    expect(dueIn(schedule)).toBe(10 * MINUTE);
    expect(schedule.intervalDays).toBe(0);
    expect(schedule.easeFactor).toBeCloseTo(2.5);
    expect(schedule.repetitions).toBe(0);
    expect(schedule.lapses).toBe(0);
    expect(schedule.reviewCount).toBe(1);
    expect(schedule.lastReviewedAt).toBe(NOW.toISOString());
  });

  it('Hard graduates in 1 day with lower ease', () => {
    const { schedule } = applyRating('w', newCard(), 'hard', NOW);
    expect(schedule.state).toBe('review');
    expect(dueIn(schedule)).toBe(DAY);
    expect(schedule.intervalDays).toBe(1);
    expect(schedule.easeFactor).toBeCloseTo(2.35);
    expect(schedule.repetitions).toBe(1);
  });

  it('Good graduates in 1 day with unchanged ease', () => {
    const { schedule } = applyRating('w', newCard(), 'good', NOW);
    expect(schedule.state).toBe('review');
    expect(dueIn(schedule)).toBe(DAY);
    expect(schedule.intervalDays).toBe(1);
    expect(schedule.easeFactor).toBeCloseTo(2.5);
    expect(schedule.repetitions).toBe(1);
  });

  it('Easy graduates in 4 days with higher ease', () => {
    const { schedule } = applyRating('w', newCard(), 'easy', NOW);
    expect(schedule.state).toBe('review');
    expect(dueIn(schedule)).toBe(4 * DAY);
    expect(schedule.intervalDays).toBe(4);
    expect(schedule.easeFactor).toBeCloseTo(2.65);
    expect(schedule.repetitions).toBe(1);
  });
});

describe('learning cards (never graduated)', () => {
  it('Again stays in learning on another 10-minute step', () => {
    const { schedule } = applyRating('w', learningCard(), 'again', NOW);
    expect(schedule.state).toBe('learning');
    expect(dueIn(schedule)).toBe(10 * MINUTE);
    expect(schedule.intervalDays).toBe(0);
    expect(schedule.easeFactor).toBeCloseTo(2.35);
    expect(schedule.repetitions).toBe(0);
    expect(schedule.lapses).toBe(0);
    expect(schedule.reviewCount).toBe(3);
  });

  it('Hard/Good graduate in 1 day; Easy in 4 days with ease changes', () => {
    const hard = applyRating('w', learningCard(), 'hard', NOW).schedule;
    expect(hard.state).toBe('review');
    expect(dueIn(hard)).toBe(DAY);
    expect(hard.easeFactor).toBeCloseTo(2.2);
    expect(hard.repetitions).toBe(1);

    const good = applyRating('w', learningCard(), 'good', NOW).schedule;
    expect(dueIn(good)).toBe(DAY);
    expect(good.easeFactor).toBeCloseTo(2.35);
    expect(good.repetitions).toBe(1);

    const easy = applyRating('w', learningCard(), 'easy', NOW).schedule;
    expect(dueIn(easy)).toBe(4 * DAY);
    expect(easy.easeFactor).toBeCloseTo(2.5);
    expect(easy.repetitions).toBe(1);
  });
});

describe('graduated review cards (interval 6d, ease 2.40)', () => {
  it('Again lapses into relearning, retaining the interval', () => {
    const { schedule, log } = applyRating('w', reviewCard(), 'again', NOW);
    expect(schedule.state).toBe('relearning');
    expect(dueIn(schedule)).toBe(10 * MINUTE);
    expect(schedule.intervalDays).toBe(6);
    expect(schedule.easeFactor).toBeCloseTo(2.2);
    expect(schedule.repetitions).toBe(0);
    expect(schedule.lapses).toBe(2);
    expect(log.stateBefore).toBe('review');
    expect(log.stateAfter).toBe('relearning');
    expect(log.intervalBeforeDays).toBe(6);
    expect(log.intervalAfterDays).toBe(6);
    expect(log.easeBefore).toBeCloseTo(2.4);
    expect(log.easeAfter).toBeCloseTo(2.2);
  });

  it('Hard/Good/Easy scale the interval as specified', () => {
    const hard = applyRating('w', reviewCard(), 'hard', NOW).schedule;
    expect(dueIn(hard)).toBe(7 * DAY);
    expect(hard.intervalDays).toBe(7);
    expect(hard.easeFactor).toBeCloseTo(2.25);
    expect(hard.repetitions).toBe(4);

    const good = applyRating('w', reviewCard(), 'good', NOW).schedule;
    expect(dueIn(good)).toBe(14 * DAY);
    expect(good.intervalDays).toBe(14);
    expect(good.easeFactor).toBeCloseTo(2.4);
    expect(good.repetitions).toBe(4);

    const easy = applyRating('w', reviewCard(), 'easy', NOW).schedule;
    expect(dueIn(easy)).toBe(19 * DAY);
    expect(easy.intervalDays).toBe(19);
    expect(easy.easeFactor).toBeCloseTo(2.55);
    expect(easy.repetitions).toBe(4);
  });
});

describe('relearning cards (retained interval 6d, ease 2.20)', () => {
  it('Again stays in relearning and counts another lapse', () => {
    const { schedule } = applyRating('w', relearningCard(), 'again', NOW);
    expect(schedule.state).toBe('relearning');
    expect(dueIn(schedule)).toBe(10 * MINUTE);
    expect(schedule.intervalDays).toBe(6);
    expect(schedule.easeFactor).toBeCloseTo(2.0);
    expect(schedule.repetitions).toBe(0);
    expect(schedule.lapses).toBe(3);
  });

  it('Hard/Good/Easy graduate at 50% / 80% / 100% of the retained interval', () => {
    const hard = applyRating('w', relearningCard(), 'hard', NOW).schedule;
    expect(hard.state).toBe('review');
    expect(dueIn(hard)).toBe(3 * DAY);
    expect(hard.intervalDays).toBe(3);
    expect(hard.easeFactor).toBeCloseTo(2.05);
    expect(hard.repetitions).toBe(1);

    const good = applyRating('w', relearningCard(), 'good', NOW).schedule;
    expect(dueIn(good)).toBe(5 * DAY);
    expect(good.easeFactor).toBeCloseTo(2.2);
    expect(good.repetitions).toBe(1);

    const easy = applyRating('w', relearningCard(), 'easy', NOW).schedule;
    expect(dueIn(easy)).toBe(6 * DAY);
    expect(easy.intervalDays).toBe(6);
    expect(easy.easeFactor).toBeCloseTo(2.35);
    expect(easy.repetitions).toBe(1);
  });
});

describe('boundaries', () => {
  it('ease factor is clamped at both ends', () => {
    const floorCard = fixture({
      state: 'review',
      dueAt: at(-DAY),
      intervalDays: 6,
      easeFactor: 1.3,
      repetitions: 1,
    });
    expect(applyRating('w', floorCard, 'again', NOW).schedule.easeFactor).toBeCloseTo(1.3);
    expect(applyRating('w', floorCard, 'hard', NOW).schedule.easeFactor).toBeCloseTo(1.3);

    const capCard = fixture({
      state: 'review',
      dueAt: at(-DAY),
      intervalDays: 6,
      easeFactor: 2.8,
      repetitions: 1,
    });
    expect(applyRating('w', capCard, 'easy', NOW).schedule.easeFactor).toBeCloseTo(2.8);

    const learningFloor = fixture({
      state: 'learning',
      dueAt: at(-MINUTE),
      intervalDays: 0,
      easeFactor: 1.32,
    });
    expect(applyRating('w', learningFloor, 'hard', NOW).schedule.easeFactor).toBeCloseTo(1.3);
  });

  it('interval is capped at 365 days', () => {
    const longCard = fixture({
      state: 'review',
      dueAt: at(-DAY),
      intervalDays: 365,
      easeFactor: 2.8,
      repetitions: 9,
    });
    expect(applyRating('w', longCard, 'good', NOW).schedule.intervalDays).toBe(365);
    expect(applyRating('w', longCard, 'easy', NOW).schedule.intervalDays).toBe(365);
    expect(dueIn(applyRating('w', longCard, 'good', NOW).schedule)).toBe(365 * DAY);
  });

  it('minimum intervals hold for a 1-day card', () => {
    const shortCard = fixture({
      state: 'review',
      dueAt: at(-DAY),
      intervalDays: 1,
      easeFactor: 1.3,
      repetitions: 1,
    });
    expect(applyRating('w', shortCard, 'hard', NOW).schedule.intervalDays).toBe(1);
    expect(applyRating('w', shortCard, 'good', NOW).schedule.intervalDays).toBe(1);
    expect(applyRating('w', shortCard, 'easy', NOW).schedule.intervalDays).toBe(4);
  });

  it('due is inclusive: due exactly now counts, 1ms later does not', () => {
    const exact = fixture({
      state: 'review',
      dueAt: NOW.toISOString(),
      intervalDays: 2,
      repetitions: 1,
    });
    expect(isDue(exact, NOW)).toBe(true);
    const future = fixture({ state: 'review', dueAt: at(1), intervalDays: 2, repetitions: 1 });
    expect(isDue(future, NOW)).toBe(false);
    expect(isDue(newCard(), NOW)).toBe(false);
  });

  it('previews match applied outcomes and mutate nothing', () => {
    for (const make of [newCard, learningCard, reviewCard, relearningCard]) {
      const schedule = make();
      const snapshot = JSON.stringify(schedule);
      const previews = previewRatings(schedule, NOW);
      expect(JSON.stringify(schedule)).toBe(snapshot);
      for (const rating of ['again', 'hard', 'good', 'easy'] as ReviewRating[]) {
        const applied = applyRating('w', schedule, rating, NOW).schedule;
        expect(previews[rating].dueAt).toBe(applied.dueAt);
        expect(previews[rating].intervalDays).toBe(applied.intervalDays);
      }
      expect(JSON.stringify(schedule)).toBe(snapshot);
    }
  });

  it('interval labels format minutes and days', () => {
    expect(formatIntervalLabel(10 * MINUTE)).toBe('10m');
    expect(formatIntervalLabel(45 * MINUTE)).toBe('45m');
    expect(formatIntervalLabel(DAY)).toBe('1d');
    expect(formatIntervalLabel(14 * DAY)).toBe('14d');
  });
});

describe('mastery estimate (derived display metric only)', () => {
  it('matches the specified formula at key points', () => {
    expect(getMasteryPercent(newCard())).toBe(0);
    expect(getMasteryPercent(learningCard())).toBe(15);
    expect(getMasteryPercent(relearningCard())).toBe(35);

    const review = (intervalDays: number, repetitions: number) =>
      fixture({ state: 'review', dueAt: at(DAY), intervalDays, repetitions });
    expect(getMasteryPercent(review(1, 1))).toBe(40);
    expect(getMasteryPercent(review(21, 2))).toBe(67);
    expect(getMasteryPercent(review(60, 3))).toBe(82);
    expect(getMasteryPercent(review(365, 9))).toBe(97);
  });

  it('status is mastered only at 80% or above', () => {
    expect(getCardStatus(newCard())).toBe('new');
    expect(getCardStatus(learningCard())).toBe('learning');
    expect(getCardStatus(relearningCard())).toBe('learning');
    const mature = fixture({ state: 'review', dueAt: at(DAY), intervalDays: 60, repetitions: 3 });
    expect(getCardStatus(mature)).toBe('mastered');
  });
});

function makeWord(id: string, schedule: ReviewSchedule, addedAt: string): VocabularyWord {
  return {
    id,
    term: id,
    phonetic: `/${id}/`,
    partOfSpeech: 'noun',
    definition: `Definition of ${id}`,
    exampleSentence: `An example with ${id} inside.`,
    synonyms: [],
    collocations: [],
    collectionId: 'test',
    schedule,
    addedAt,
  };
}

describe('session queue building and learning steps', () => {
  const dueOld = makeWord(
    'due-old',
    fixture({ state: 'review', dueAt: at(-3 * DAY), intervalDays: 2, repetitions: 1 }),
    '2026-01-03',
  );
  const dueRecent = makeWord(
    'due-recent',
    fixture({ state: 'review', dueAt: at(-DAY), intervalDays: 6, repetitions: 1 }),
    '2026-01-05',
  );
  const futureReview = makeWord(
    'future',
    fixture({ state: 'review', dueAt: at(2 * DAY), intervalDays: 9, repetitions: 1 }),
    '2026-01-04',
  );
  const learningHeld = makeWord(
    'held',
    fixture({ state: 'learning', dueAt: at(10 * MINUTE), intervalDays: 0 }),
    '2026-01-02',
  );
  const fresh = makeWord('fresh', newCard(), '2026-01-01');

  it('orders due cards by due time, then appends new cards', () => {
    const queue = buildReviewQueue([fresh, dueRecent, futureReview, learningHeld, dueOld], NOW);
    expect(queue).toEqual([
      { wordId: 'due-old', source: 'due' },
      { wordId: 'due-recent', source: 'due' },
      { wordId: 'fresh', source: 'new' },
    ]);
  });

  it('rejects schedules that violate state invariants', () => {
    // A graduated card must have a due date and a positive interval.
    expect(() =>
      applyRating('w', { ...reviewCard(), dueAt: null }, 'good', NOW),
    ).toThrow(/schedule invariant/i);
    expect(() =>
      applyRating('w', { ...reviewCard(), intervalDays: 0 }, 'good', NOW),
    ).toThrow(/schedule invariant/i);
    // A new card must not be scheduled yet.
    expect(() =>
      applyRating('w', { ...newCard(), dueAt: at(DAY) }, 'again', NOW),
    ).toThrow(/schedule invariant/i);
    // A learning card has no graduated interval.
    expect(() =>
      applyRating('w', { ...learningCard(), intervalDays: 3 }, 'good', NOW),
    ).toThrow(/schedule invariant/i);
    // Ease factor must stay inside the scheduler's bounds.
    expect(() =>
      applyRating('w', { ...reviewCard(), easeFactor: 3.5 }, 'good', NOW),
    ).toThrow(/schedule invariant/i);
    // Previews enforce the same boundary (no silent fallback defaults).
    expect(() => previewRatings({ ...reviewCard(), dueAt: null }, NOW)).toThrow(
      /schedule invariant/i,
    );
    // The factory refuses to manufacture invalid schedules.
    expect(() =>
      createReviewSchedule({ state: 'review', dueAt: at(DAY), intervalDays: 0, repetitions: 1 }),
    ).toThrow(/schedule invariant/i);
  });

  it('an Again learning step becomes due exactly 10 minutes later', () => {
    const { schedule } = applyRating('due-old', dueOld.schedule, 'again', NOW);
    expect(schedule.dueAt).toBe(at(10 * MINUTE));

    const stepped = makeWord('due-old', schedule, dueOld.addedAt);
    const before = buildReviewQueue([stepped], new Date(NOW.getTime() + 9 * MINUTE));
    expect(before).toEqual([]);
    const atStep = buildReviewQueue([stepped], new Date(NOW.getTime() + 10 * MINUTE));
    expect(atStep).toEqual([{ wordId: 'due-old', source: 'due' }]);
  });
});

describe('schedule invariant hardening', () => {
  it('rejects an unknown card state instead of silently passing it through', () => {
    expect(() => createReviewSchedule({ state: 'bogus' as never })).toThrow(/invariant/i);
    expect(() =>
      applyRating('w', { ...reviewCard(), state: 'bogus' as never }, 'good', NOW),
    ).toThrow(/invariant/i);
  });

  it('rejects unparseable timestamps in dueAt / lastReviewedAt', () => {
    expect(() => previewRatings({ ...reviewCard(), dueAt: 'not-a-date' }, NOW)).toThrow(
      /invariant/i,
    );
    expect(() =>
      applyRating('w', { ...reviewCard(), lastReviewedAt: 'garbage' }, 'good', NOW),
    ).toThrow(/invariant/i);
  });

  it('rejects intervals beyond the scheduler maximum', () => {
    expect(() =>
      createReviewSchedule({
        state: 'review',
        dueAt: at(400 * DAY),
        intervalDays: 400,
        repetitions: 2,
      }),
    ).toThrow(/invariant/i);
  });

  it('new cards must be untouched: no lapses, reviews or timestamps', () => {
    expect(() => createReviewSchedule({ lapses: 1 })).toThrow(/invariant/i);
    expect(() => createReviewSchedule({ reviewCount: 1 })).toThrow(/invariant/i);
    expect(() => createReviewSchedule({ lastReviewedAt: at(-DAY) })).toThrow(/invariant/i);
  });
});

import type {
  CardState,
  ReviewOutcome,
  ReviewRating,
  ReviewSchedule,
  SchedulePreview,
} from '../types/review';
import type { MasteryStatus, VocabularyWord } from '../types/vocabulary';

/**
 * Pure spaced-repetition scheduler (Phase 6) — a simplified SM-2 variant
 * with Anki-style learning steps.
 *
 * Rules of the house:
 * - No React, no clock reads: every function takes an injected `now`.
 * - No mutation: `applyRating` returns a fresh schedule; inputs are
 *   never modified (previews reuse the same transition code, so a
 *   previewed interval can never differ from the applied one).
 * - All timestamps are ISO strings; day arithmetic is exact millisecond
 *   arithmetic, never timezone-dependent calendar math.
 */

export const LEARNING_STEP_MS = 10 * 60 * 1000;
export const INITIAL_EASE_FACTOR = 2.5;
export const MIN_EASE_FACTOR = 1.3;
export const MAX_EASE_FACTOR = 2.8;
export const MAX_INTERVAL_DAYS = 365;
export const GRADUATING_INTERVAL_DAYS = 1;
export const EASY_GRADUATING_INTERVAL_DAYS = 4;
export const EASY_INTERVAL_BONUS = 1.3;
export const HARD_INTERVAL_FACTOR = 1.2;
/** Mastery % at or above which a card counts as "mastered" for display. */
export const MASTERED_THRESHOLD = 80;
/** Relearning graduation: scale the retained interval back up by rating. */
export const RELEARNING_GRADUATION_FACTORS: Record<'hard' | 'good' | 'easy', number> = {
  hard: 0.5,
  good: 0.8,
  easy: 1,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Cross-field invariants every schedule must satisfy, one rule set per
 * state. Enforced fail-fast at the scheduler's boundaries (factory,
 * preview, apply) so invalid states — e.g. from seed data or a future
 * persistence import — throw immediately instead of being silently
 * reinterpreted by a later transition. Display-only readers
 * (mastery/status) deliberately do not call this: rendering must never
 * throw on data the scheduler would never have produced.
 */
export function assertScheduleInvariants(schedule: ReviewSchedule): void {
  const fail = (rule: string): never => {
    throw new Error(
      `Invalid review schedule invariant: ${rule} (state=${schedule.state})`,
    );
  };

  if (
    !Number.isFinite(schedule.easeFactor) ||
    schedule.easeFactor < MIN_EASE_FACTOR ||
    schedule.easeFactor > MAX_EASE_FACTOR
  ) {
    fail(`easeFactor ${schedule.easeFactor} outside [${MIN_EASE_FACTOR}, ${MAX_EASE_FACTOR}]`);
  }
  for (const field of ['intervalDays', 'repetitions', 'lapses', 'reviewCount'] as const) {
    const value = schedule[field];
    if (!Number.isInteger(value) || value < 0) fail(`${field} must be a non-negative integer`);
  }
  if (schedule.intervalDays > MAX_INTERVAL_DAYS) {
    fail(`intervalDays ${schedule.intervalDays} exceeds maximum ${MAX_INTERVAL_DAYS}`);
  }
  // Timestamps must be real ISO instants when present — an unparseable
  // dueAt would silently never come due and crash date formatting.
  for (const [field, value] of [
    ['dueAt', schedule.dueAt],
    ['lastReviewedAt', schedule.lastReviewedAt],
  ] as const) {
    if (value !== null && (typeof value !== 'string' || !Number.isFinite(Date.parse(value)))) {
      fail(`${field} must be null or a parseable ISO timestamp`);
    }
  }

  switch (schedule.state) {
    case 'new':
      if (schedule.dueAt !== null) fail('new cards have no dueAt');
      if (schedule.intervalDays !== 0) fail('new cards have intervalDays 0');
      if (schedule.repetitions !== 0) fail('new cards have repetitions 0');
      if (schedule.lapses !== 0) fail('new cards have no lapses');
      if (schedule.reviewCount !== 0) fail('new cards have reviewCount 0');
      if (schedule.lastReviewedAt !== null) fail('new cards have no lastReviewedAt');
      break;
    case 'learning':
      if (schedule.dueAt === null) fail('learning cards are on a dated step');
      if (schedule.intervalDays !== 0) fail('learning cards have intervalDays 0');
      if (schedule.repetitions !== 0) fail('learning cards have repetitions 0');
      break;
    case 'review':
      if (schedule.dueAt === null) fail('review cards have a dueAt');
      if (schedule.intervalDays < 1) fail('review cards have intervalDays >= 1');
      if (schedule.repetitions < 1) fail('review cards have repetitions >= 1');
      break;
    case 'relearning':
      if (schedule.dueAt === null) fail('relearning cards are on a dated step');
      if (schedule.intervalDays < 1) fail('relearning retains its graduated interval');
      if (schedule.repetitions !== 0) fail('relearning cards have repetitions 0');
      if (schedule.lapses < 1) fail('relearning implies at least one lapse');
      break;
    default:
      fail(`unknown card state "${String(schedule.state)}"`);
  }
}

/** A fresh schedule for a word that has never been reviewed. */
export function createReviewSchedule(overrides: Partial<ReviewSchedule> = {}): ReviewSchedule {
  const schedule: ReviewSchedule = {
    state: 'new',
    dueAt: null,
    intervalDays: 0,
    easeFactor: INITIAL_EASE_FACTOR,
    repetitions: 0,
    lapses: 0,
    lastReviewedAt: null,
    reviewCount: 0,
    ...overrides,
  };
  assertScheduleInvariants(schedule);
  return schedule;
}

function clampEase(easeFactor: number): number {
  return Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, easeFactor));
}

function clampInterval(days: number, minimum: number): number {
  return Math.min(MAX_INTERVAL_DAYS, Math.max(minimum, Math.round(days)));
}

function addMs(date: Date, ms: number): string {
  return new Date(date.getTime() + ms).toISOString();
}

/**
 * Core transition table. Returns the next schedule without touching the
 * input. `previewRatings` and `applyRating` both derive from this, which
 * is what guarantees previewed and applied intervals always match.
 */
function transition(schedule: ReviewSchedule, rating: ReviewRating, now: Date): ReviewSchedule {
  const next: ReviewSchedule = {
    ...schedule,
    lastReviewedAt: now.toISOString(),
    reviewCount: schedule.reviewCount + 1,
  };

  const graduate = (intervalDays: number, easeFactor: number) => {
    const clamped = clampInterval(intervalDays, GRADUATING_INTERVAL_DAYS);
    next.state = 'review';
    next.intervalDays = clamped;
    next.easeFactor = clampEase(easeFactor);
    // Only called for new/learning cards, whose repetitions are
    // invariantly 0 (see assertScheduleInvariants) — graduation is
    // always the first successful repetition.
    next.repetitions = 1;
    next.dueAt = addMs(now, clamped * DAY_MS);
  };

  switch (schedule.state) {
    case 'new':
    case 'learning': {
      // Never graduated yet. Again stays on the 10-minute step; any pass
      // graduates the card (Easy gets the bonus interval and ease bump).
      if (rating === 'again') {
        next.state = 'learning';
        next.intervalDays = 0;
        next.repetitions = 0;
        next.dueAt = addMs(now, LEARNING_STEP_MS);
      } else if (rating === 'hard') {
        graduate(GRADUATING_INTERVAL_DAYS, schedule.easeFactor - 0.15);
      } else if (rating === 'good') {
        graduate(GRADUATING_INTERVAL_DAYS, schedule.easeFactor);
      } else {
        graduate(EASY_GRADUATING_INTERVAL_DAYS, schedule.easeFactor + 0.15);
      }
      break;
    }
    case 'review': {
      if (rating === 'again') {
        next.state = 'relearning';
        next.easeFactor = clampEase(schedule.easeFactor - 0.2);
        next.repetitions = 0;
        next.lapses = schedule.lapses + 1;
        next.dueAt = addMs(now, LEARNING_STEP_MS);
        // intervalDays is retained on purpose: relearning graduation
        // scales from the last graduated interval.
      } else if (rating === 'hard') {
        const interval = clampInterval(schedule.intervalDays * HARD_INTERVAL_FACTOR, 1);
        next.intervalDays = interval;
        next.easeFactor = clampEase(schedule.easeFactor - 0.15);
        next.repetitions = schedule.repetitions + 1;
        next.dueAt = addMs(now, interval * DAY_MS);
      } else if (rating === 'good') {
        const interval = clampInterval(schedule.intervalDays * schedule.easeFactor, 1);
        next.intervalDays = interval;
        next.repetitions = schedule.repetitions + 1;
        next.dueAt = addMs(now, interval * DAY_MS);
      } else {
        const interval = clampInterval(
          schedule.intervalDays * schedule.easeFactor * EASY_INTERVAL_BONUS,
          EASY_GRADUATING_INTERVAL_DAYS,
        );
        next.intervalDays = interval;
        next.easeFactor = clampEase(schedule.easeFactor + 0.15);
        next.repetitions = schedule.repetitions + 1;
        next.dueAt = addMs(now, interval * DAY_MS);
      }
      break;
    }
    case 'relearning': {
      if (rating === 'again') {
        next.easeFactor = clampEase(schedule.easeFactor - 0.2);
        next.repetitions = 0;
        next.lapses = schedule.lapses + 1;
        next.dueAt = addMs(now, LEARNING_STEP_MS);
      } else {
        const factor = RELEARNING_GRADUATION_FACTORS[rating];
        const minimum = rating === 'easy' ? EASY_GRADUATING_INTERVAL_DAYS : 1;
        const interval = clampInterval(schedule.intervalDays * factor, minimum);
        next.state = 'review';
        next.intervalDays = interval;
        next.repetitions = 1;
        if (rating === 'hard') next.easeFactor = clampEase(schedule.easeFactor - 0.15);
        if (rating === 'easy') next.easeFactor = clampEase(schedule.easeFactor + 0.15);
        next.dueAt = addMs(now, interval * DAY_MS);
      }
      break;
    }
  }

  return next;
}

/** Format a millisecond duration the way rating buttons display it. */
export function formatIntervalLabel(durationMs: number): string {
  if (durationMs < DAY_MS) {
    return `${Math.max(1, Math.round(durationMs / 60000))}m`;
  }
  return `${Math.round(durationMs / DAY_MS)}d`;
}

/** What each rating would do to this card right now. Pure — no mutation. */
export function previewRatings(
  schedule: ReviewSchedule,
  now: Date,
): Record<ReviewRating, SchedulePreview> {
  assertScheduleInvariants(schedule);
  const ratings: ReviewRating[] = ['again', 'hard', 'good', 'easy'];
  const previews = {} as Record<ReviewRating, SchedulePreview>;
  for (const rating of ratings) {
    const candidate = transition(schedule, rating, now);
    // Preview must be held to the same standard as apply: a candidate
    // that violates invariants fails loudly here, never previews.
    assertScheduleInvariants(candidate);
    // Every transition sets a dueAt; if a future branch forgets, fail
    // loudly here instead of previewing a plausible-looking default.
    const dueAt = candidate.dueAt;
    if (dueAt === null) {
      throw new Error(
        `Invalid review schedule invariant: transition for "${rating}" produced no dueAt`,
      );
    }
    previews[rating] = {
      rating,
      dueAt,
      intervalDays: candidate.intervalDays,
      intervalLabel: formatIntervalLabel(Date.parse(dueAt) - now.getTime()),
    };
  }
  return previews;
}

/** Apply a rating: next schedule plus its history-log draft. Pure. */
export function applyRating(
  wordId: string,
  schedule: ReviewSchedule,
  rating: ReviewRating,
  now: Date,
): ReviewOutcome {
  assertScheduleInvariants(schedule);
  const next = transition(schedule, rating, now);
  assertScheduleInvariants(next);
  return {
    schedule: next,
    log: {
      wordId,
      reviewedAt: now.toISOString(),
      rating,
      stateBefore: schedule.state,
      stateAfter: next.state,
      intervalBeforeDays: schedule.intervalDays,
      intervalAfterDays: next.intervalDays,
      easeBefore: schedule.easeFactor,
      easeAfter: next.easeFactor,
      dueAtBefore: schedule.dueAt,
      dueAtAfter: next.dueAt,
    },
  };
}

/** Is this card's scheduled time at or before `now`? New cards never are. */
export function isDue(schedule: ReviewSchedule, now: Date): boolean {
  return schedule.dueAt !== null && Date.parse(schedule.dueAt) <= now.getTime();
}

/**
 * Derived memory-strength estimate (0–99) for display only.
 *
 * This is a scheduling-derived indicator — it estimates how securely a
 * word is currently scheduled, not whether someone can use the word
 * correctly. It never feeds back into scheduling.
 */
export function getMasteryPercent(schedule: ReviewSchedule): number {
  switch (schedule.state) {
    case 'new':
      return 0;
    case 'learning':
      return 15;
    case 'relearning':
      return 35;
    case 'review': {
      const interval = Math.max(1, schedule.intervalDays);
      const repetitionBonus = Math.min(10, schedule.repetitions * 2);
      const estimate = Math.round(35 + (55 * interval) / (interval + 20) + repetitionBonus);
      return Math.min(99, Math.max(0, estimate));
    }
  }
}

/** UI status label derived from the schedule (see getMasteryPercent). */
export function getCardStatus(schedule: ReviewSchedule): MasteryStatus {
  if (schedule.state === 'new') return 'new';
  return getMasteryPercent(schedule) >= MASTERED_THRESHOLD ? 'mastered' : 'learning';
}

export interface SessionQueueItem {
  wordId: string;
  source: 'due' | 'new';
}

function byDueThenAdded(a: VocabularyWord, b: VocabularyWord): number {
  const dueDiff = Date.parse(a.schedule.dueAt ?? '') - Date.parse(b.schedule.dueAt ?? '');
  if (dueDiff !== 0) return dueDiff;
  if (a.addedAt !== b.addedAt) return a.addedAt.localeCompare(b.addedAt);
  return a.id.localeCompare(b.id);
}

/**
 * Cards a session starting at `now` should contain: everything due now
 * (learning steps and reviews, oldest first), then new cards. Cards in a
 * future learning step are excluded until their step time arrives.
 */
export function buildReviewQueue(words: VocabularyWord[], now: Date): SessionQueueItem[] {
  const due = words
    .filter((word) => word.schedule.state !== 'new' && isDue(word.schedule, now))
    .sort(byDueThenAdded)
    .map((word) => ({ wordId: word.id, source: 'due' as const }));
  const fresh = words
    .filter((word) => word.schedule.state === 'new')
    .sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id))
    .map((word) => ({ wordId: word.id, source: 'new' as const }));
  return [...due, ...fresh];
}

/** Card-state label for compact UI copy. */
export function cardStateLabel(state: CardState): string {
  switch (state) {
    case 'new':
      return 'New';
    case 'learning':
      return 'Learning';
    case 'relearning':
      return 'Relearning';
    case 'review':
      return 'Review';
  }
}

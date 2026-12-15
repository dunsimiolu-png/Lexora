/**
 * Spaced-repetition types (Phase 6).
 *
 * These types deliberately mirror the future persistence boundary: a
 * `ReviewSchedule` is the per-word progress row, and a `ReviewLogEntry`
 * is one append-only history row. The scheduler (`src/lib/reviewScheduler.ts`)
 * is the only code that transitions schedules, and it is pure — every
 * function takes an injected `now` instead of reading the clock.
 */

/** Self-rating given to a flashcard after revealing the answer. */
export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

/**
 * Lifecycle of a card:
 * - `new` — never rated; no due timestamp yet.
 * - `learning` — rated again before ever graduating; on a 10-minute step,
 *   with no graduated interval (`intervalDays` stays 0).
 * - `review` — graduated; scheduled by a real day-based interval.
 * - `relearning` — graduated once, then lapsed; on a 10-minute step, but
 *   the last graduated interval is retained for graduation maths.
 */
export type CardState = 'new' | 'learning' | 'review' | 'relearning';

/** Per-word scheduling progress. All timestamps are ISO strings (UTC). */
export interface ReviewSchedule {
  state: CardState;
  /** Next time the card should be shown, ISO instant; null only when `new`. */
  dueAt: string | null;
  /**
   * Last graduated interval in whole days. 0 while new/learning; retained
   * (not reset) while relearning so graduation can scale from it.
   */
  intervalDays: number;
  /** SM-2 ease factor, bounded 1.3–2.8, starts at 2.5. */
  easeFactor: number;
  /** Consecutive passes since graduation (or since the last lapse). */
  repetitions: number;
  /** Again ratings given after the card had graduated at least once. */
  lapses: number;
  lastReviewedAt: string | null;
  reviewCount: number;
}

/** One append-only review event — the future `review_log` table row. */
export interface ReviewLogEntry {
  id: string;
  wordId: string;
  reviewedAt: string;
  rating: ReviewRating;
  stateBefore: CardState;
  stateAfter: CardState;
  intervalBeforeDays: number;
  intervalAfterDays: number;
  easeBefore: number;
  easeAfter: number;
  dueAtBefore: string | null;
  dueAtAfter: string | null;
}

/** What one rating button would do right now — previewed before applying. */
export interface SchedulePreview {
  rating: ReviewRating;
  /** ISO instant the card would become due. */
  dueAt: string;
  intervalDays: number;
  /** Human label such as `10m`, `1d`, `14d` — derived from `dueAt - now`. */
  intervalLabel: string;
}

/** Result of applying one rating: the next schedule plus its log draft. */
export interface ReviewOutcome {
  schedule: ReviewSchedule;
  log: Omit<ReviewLogEntry, 'id'>;
}

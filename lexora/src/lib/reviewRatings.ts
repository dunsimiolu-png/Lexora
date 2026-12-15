import type { ReviewRating } from '../types/review';

/**
 * Single source of truth for the rating ↔ keyboard mapping.
 * The RatingBar displays these keys; the session keyboard handler
 * consumes the inverse. Deriving one from the other makes drift
 * between button order and key behaviour impossible.
 */
export const RATING_KEYS: Record<ReviewRating, string> = {
  again: '1',
  hard: '2',
  good: '3',
  easy: '4',
};

/** Inverse lookup: keyboard key → rating. */
export const RATING_BY_KEY: Record<string, ReviewRating> = Object.fromEntries(
  (Object.entries(RATING_KEYS) as [ReviewRating, string][]).map(([rating, key]) => [key, rating]),
);

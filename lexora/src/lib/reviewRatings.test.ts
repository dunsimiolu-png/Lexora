import { describe, expect, it } from 'vitest';
import { RATING_BY_KEY, RATING_KEYS } from './reviewRatings';
import type { ReviewRating } from '../types/review';

/**
 * The rating→keyboard mapping is one policy with two consumers (the
 * RatingBar hints and the session keyboard handler). These tests pin the
 * single source of truth so the two can never drift apart.
 */

describe('rating key bindings', () => {
  const ratings: ReviewRating[] = ['again', 'hard', 'good', 'easy'];

  it('assigns keys 1-4 in rating order', () => {
    expect(RATING_KEYS).toEqual({ again: '1', hard: '2', good: '3', easy: '4' });
  });

  it('every rating key resolves back to its rating', () => {
    for (const rating of ratings) {
      expect(RATING_BY_KEY[RATING_KEYS[rating]]).toBe(rating);
    }
    expect(Object.keys(RATING_BY_KEY)).toHaveLength(4);
  });
});

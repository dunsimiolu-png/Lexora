import { assertScheduleInvariants } from './reviewScheduler';
import type { ReviewLogEntry } from '../types/review';
import type { Collection, VocabularyWord } from '../types/vocabulary';

/**
 * Local persistence (post-Phase-6 slice). The whole app state that used
 * to live only in memory — words (with schedules), collections and the
 * review log — is serialised to one versioned localStorage record.
 *
 * The shape deliberately mirrors the future Supabase tables
 * (`words`, `collections`, `review_state`, `review_log`); swapping this
 * adapter for a Supabase one later should not change any component.
 * Loading is fail-safe: anything malformed (old version, bad JSON, or
 * schedules that violate scheduler invariants) yields `null`, and the
 * caller falls back to seed data instead of crashing.
 */

export interface PersistedState {
  version: 1;
  words: VocabularyWord[];
  collections: Collection[];
  reviewLog: ReviewLogEntry[];
}

export const STORAGE_KEY = 'lexora:v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null; // storage blocked (private mode, sandboxed iframe, …)
  }
}

export function serializeState(state: PersistedState): string {
  return JSON.stringify(state);
}

/** Parse + validate a stored record. Returns null for anything unusable. */
export function parseState(raw: string | null): PersistedState | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const candidate = data as Partial<PersistedState>;
  if (candidate.version !== 1) return null;
  if (!Array.isArray(candidate.words) || !Array.isArray(candidate.collections)) return null;
  if (!Array.isArray(candidate.reviewLog)) return null;
  // Schedules must satisfy scheduler invariants; one bad word discards
  // the whole record (reseeding beats rendering corrupt state).
  try {
    for (const word of candidate.words as VocabularyWord[]) {
      if (!word || typeof word !== 'object' || !('schedule' in word)) return null;
      assertScheduleInvariants(word.schedule);
    }
  } catch {
    return null;
  }
  return {
    version: 1,
    words: candidate.words as VocabularyWord[],
    collections: candidate.collections as Collection[],
    reviewLog: candidate.reviewLog as ReviewLogEntry[],
  };
}

export function loadState(storage: StorageLike | null = defaultStorage()): PersistedState | null {
  if (!storage) return null;
  try {
    return parseState(storage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Persist state. Returns false when storage is unavailable or full. */
export function saveState(
  state: PersistedState,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, serializeState(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unreachable.
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Current streak: consecutive UTC days (ending today, or yesterday if
 * today has no review yet) containing at least one logged review.
 */
export function streakFromLog(log: ReviewLogEntry[], now: Date): number {
  if (log.length === 0) return 0;
  const days = new Set(log.map((entry) => entry.reviewedAt.slice(0, 10)));
  let cursor = Date.parse(dayKey(now.getTime()));
  if (!days.has(dayKey(cursor))) cursor -= DAY_MS; // streak may end yesterday
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

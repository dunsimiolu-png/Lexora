import { assertScheduleInvariants } from './reviewScheduler';
import type { CardState, ReviewLogEntry, ReviewRating } from '../types/review';
import type { Collection, PartOfSpeech, VocabularyWord } from '../types/vocabulary';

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
  version: 2;
  words: VocabularyWord[];
  collections: Collection[];
  reviewLog: ReviewLogEntry[];
}

/** v2: the AI-era fresh start — v1 records (which seeded sample words)
 *  are intentionally abandoned so every user begins with an empty library. */
export const STORAGE_KEY = 'lexora:v2';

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

const PARTS_OF_SPEECH: readonly PartOfSpeech[] = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];
const CARD_STATES: readonly CardState[] = ['new', 'learning', 'review', 'relearning'];
const RATINGS: readonly ReviewRating[] = ['again', 'hard', 'good', 'easy'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');
const isParseableTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
const isNullableTimestamp = (value: unknown): value is string | null =>
  value === null || isParseableTimestamp(value);

/** Structural checks for one stored word. Schedules additionally go through the scheduler invariants. */
function isValidWord(value: unknown): value is VocabularyWord {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.id) || !isNonEmptyString(value.term)) return false;
  if (typeof value.definition !== 'string' || typeof value.phonetic !== 'string') return false;
  if (typeof value.exampleSentence !== 'string') return false;
  if (!PARTS_OF_SPEECH.includes(value.partOfSpeech as PartOfSpeech)) return false;
  if (!isStringArray(value.synonyms) || !isStringArray(value.collocations)) return false;
  if (!isNonEmptyString(value.collectionId)) return false;
  if (typeof value.addedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.addedAt)) return false;
  if (value.flagged !== undefined && typeof value.flagged !== 'boolean') return false;
  if (
    value.confusingWith !== undefined &&
    (!isRecord(value.confusingWith) ||
      typeof value.confusingWith.term !== 'string' ||
      typeof value.confusingWith.note !== 'string')
  ) {
    return false;
  }
  if (!('schedule' in value)) return false;
  try {
    assertScheduleInvariants(value.schedule as VocabularyWord['schedule']);
  } catch {
    return false;
  }
  return true;
}

function isValidCollection(value: unknown): value is Collection {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    typeof value.shortName === 'string' &&
    typeof value.description === 'string'
  );
}

function isValidLogEntry(value: unknown): value is ReviewLogEntry {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.wordId) &&
    isParseableTimestamp(value.reviewedAt) &&
    RATINGS.includes(value.rating as ReviewRating) &&
    CARD_STATES.includes(value.stateBefore as CardState) &&
    CARD_STATES.includes(value.stateAfter as CardState) &&
    Number.isInteger(value.intervalBeforeDays) &&
    (value.intervalBeforeDays as number) >= 0 &&
    Number.isInteger(value.intervalAfterDays) &&
    (value.intervalAfterDays as number) >= 0 &&
    Number.isFinite(value.easeBefore) &&
    Number.isFinite(value.easeAfter) &&
    isNullableTimestamp(value.dueAtBefore) &&
    isNullableTimestamp(value.dueAtAfter)
  );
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
  if (!isRecord(data)) return null;
  if (data.version !== 2) return null;
  if (!Array.isArray(data.words) || !Array.isArray(data.collections)) return null;
  if (!Array.isArray(data.reviewLog)) return null;
  // Field-level validation: malformed entries must never reach render
  // code (string methods on numbers, bad dates, duplicate ids). One bad
  // entry discards the whole record — reseeding beats corrupt state.
  // Log entries may legitimately reference deleted words (history), so
  // wordId is only shape-checked, not resolved.
  if (data.collections.length === 0) return null;
  if (!data.collections.every(isValidCollection)) return null;
  if (!data.words.every(isValidWord)) return null;
  if (!data.reviewLog.every(isValidLogEntry)) return null;
  const wordIds = new Set(data.words.map((word) => word.id));
  if (wordIds.size !== data.words.length) return null;
  const collectionIds = new Set(data.collections.map((collection) => collection.id));
  if (collectionIds.size !== data.collections.length) return null;
  const logIds = new Set(data.reviewLog.map((entry) => entry.id));
  if (logIds.size !== data.reviewLog.length) return null;
  if (!data.words.every((word) => collectionIds.has(word.collectionId))) return null;
  return {
    version: 2,
    words: data.words,
    collections: data.collections,
    reviewLog: data.reviewLog,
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

/** Local calendar day (yyyy-mm-dd) for an instant — streaks follow the
 * learner's local days, not UTC buckets. */
export function dayKeyLocal(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function localMidnight(date: Date): Date {
  const midnight = new Date(date);
  midnight.setHours(0, 0, 0, 0);
  return midnight;
}

function reviewedDays(log: ReviewLogEntry[]): Set<string> {
  const days = new Set<string>();
  for (const entry of log) {
    const time = Date.parse(entry.reviewedAt);
    if (Number.isFinite(time)) days.add(dayKeyLocal(new Date(time)));
  }
  return days;
}

/**
 * Current streak: consecutive local days (ending today, or yesterday if
 * today has no review yet) containing at least one logged review.
 */
export function streakFromLog(log: ReviewLogEntry[], now: Date): number {
  if (log.length === 0) return 0;
  const days = reviewedDays(log);
  const cursor = localMidnight(now);
  if (!days.has(dayKeyLocal(cursor))) cursor.setDate(cursor.getDate() - 1); // streak may end yesterday
  let streak = 0;
  while (days.has(dayKeyLocal(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Distinct local days with reviews in the last `dayCount` days (incl. today). */
export function activeDayCount(log: ReviewLogEntry[], now: Date, dayCount = 7): number {
  const days = reviewedDays(log);
  const cursor = localMidnight(now);
  let active = 0;
  for (let i = 0; i < dayCount; i += 1) {
    if (days.has(dayKeyLocal(cursor))) active += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return active;
}

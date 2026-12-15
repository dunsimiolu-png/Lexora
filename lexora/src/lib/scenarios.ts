import type { Collection, PracticeScenario, VocabularyWord } from '../types/vocabulary';

/**
 * On-device cache for AI-generated practice scenarios. Scenarios are
 * generated from the user's words, so the cache is keyed by a
 * fingerprint of those words + collections: change the library and the
 * cached scenarios stop matching (the Dashboard then offers a fresh
 * generation instead of showing stale exercises).
 */

export const SCENARIO_CACHE_KEY = 'lexora:scenarios:v1';

export interface ScenarioCache {
  scenarios: PracticeScenario[];
  fingerprint: string;
}

const PRACTICE_KINDS: readonly PracticeScenario['kind'][] = [
  'scenario-quiz',
  'word-arrangement',
  'fill-in-the-blank',
  'sentence-building',
];

/** djb2 fingerprint over word ids/terms/collections — order-independent. */
export function scenariosFingerprint(words: VocabularyWord[], collections: Collection[]): string {
  const wordPart = words
    .map((word) => `${word.id}:${word.term}:${word.collectionId}`)
    .sort()
    .join('|');
  const collectionPart = collections
    .map((collection) => collection.id)
    .sort()
    .join('|');
  const input = `${wordPart}#${collectionPart}`;
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(36);
}

function isValidScenario(value: unknown): value is PracticeScenario {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const scenario = value as Record<string, unknown>;
  return (
    typeof scenario.id === 'string' &&
    typeof scenario.kind === 'string' &&
    (PRACTICE_KINDS as readonly string[]).includes(scenario.kind) &&
    typeof scenario.title === 'string' &&
    typeof scenario.description === 'string'
  );
}

export function loadScenarioCache(
  storage: Storage | null = defaultStorage(),
): ScenarioCache | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SCENARIO_CACHE_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
    const record = data as Record<string, unknown>;
    if (!Array.isArray(record.scenarios) || typeof record.fingerprint !== 'string') return null;
    if (!record.scenarios.every(isValidScenario)) return null;
    return { scenarios: record.scenarios, fingerprint: record.fingerprint };
  } catch {
    return null;
  }
}

export function saveScenarioCache(
  cache: ScenarioCache,
  storage: Storage | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SCENARIO_CACHE_KEY, JSON.stringify(cache));
    return true;
  } catch {
    return false;
  }
}

export function clearScenarioCache(storage: Storage | null = defaultStorage()): void {
  try {
    storage?.removeItem(SCENARIO_CACHE_KEY);
  } catch {
    // Nothing to clear if storage is unreachable.
  }
}

function defaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

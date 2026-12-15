import type { PartOfSpeech, PracticeScenario, VocabularyWord, Collection } from '../types/vocabulary';

/**
 * Client for the AI generation endpoints (see lexora/api/ai/*.ts).
 * The API key lives server-side in Vercel env vars — never in this
 * bundle. Every response is re-validated here before it can reach a
 * form or the Dashboard: malformed model output becomes a clear error,
 * never half-filled UI.
 */

export interface AiWordDetails {
  phonetic: string;
  partOfSpeech: PartOfSpeech;
  definition: string;
  exampleSentence: string;
  synonyms: string[];
  collocations: string[];
}

export class AiError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
}

const TIMEOUT_MS = 30_000;
const PARTS_OF_SPEECH: readonly PartOfSpeech[] = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];
const PRACTICE_KINDS: readonly PracticeScenario['kind'][] = [
  'scenario-quiz',
  'word-arrangement',
  'fill-in-the-blank',
  'sentence-building',
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function cleanStringList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    const cleaned = cleanString(item, maxLength);
    const key = cleaned.toLowerCase();
    if (cleaned && !seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
    if (result.length >= maxItems) break;
  }
  return result;
}

async function postJson(
  path: string,
  body: unknown,
  localDevHint = 'You can fill the form in manually.',
  signal?: AbortSignal,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  // Forward a caller abort (cancel button, dialog close, superseded run)
  // into the request; the timeout above still bounds the total wait.
  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forwardAbort, { once: true });
  }
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
    if (signal?.aborted) throw new AiError('Generation cancelled.');
    throw new AiError('Could not reach the AI service. Check your connection and try again.');
  }
  clearTimeout(timer);
  signal?.removeEventListener('abort', forwardAbort);

  // Local `vite dev` has no /api functions — it answers with the SPA
  // HTML. Say so plainly instead of pretending the AI misbehaved.
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new AiError(
      `AI generation only runs on the deployed site, not in local dev. ${localDevHint}`,
      response.status,
    );
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const serverMessage = isRecord(data) && typeof data.error === 'string' ? data.error : null;
    throw new AiError(
      serverMessage ?? 'AI generation is unavailable right now. You can fill the form in manually.',
      response.status,
    );
  }
  return data;
}

/** Validate + sanitize one AI word-details payload. Throws AiError when unusable. */
export function parseAiWordDetails(data: unknown): AiWordDetails {
  if (!isRecord(data)) throw new AiError('The AI returned an unexpected response. Please try again.');
  const definition = cleanString(data.definition, 500);
  if (!definition) throw new AiError('The AI could not generate a definition for that word yet.');
  const partOfSpeech = cleanString(data.partOfSpeech, 24).toLowerCase();
  return {
    phonetic: cleanString(data.phonetic, 80),
    partOfSpeech: (PARTS_OF_SPEECH as readonly string[]).includes(partOfSpeech)
      ? (partOfSpeech as PartOfSpeech)
      : 'noun',
    definition,
    exampleSentence: cleanString(data.exampleSentence, 400),
    synonyms: cleanStringList(data.synonyms, 6, 60),
    collocations: cleanStringList(data.collocations, 6, 80),
  };
}

const normalizeTermKey = (term: string) => term.trim().toLowerCase();

/**
 * In-flight word-detail requests, deduped by term so concurrent duplicate
 * actions (double click, batch + single fill) cost one API call. Entries
 * are removed on settle — only concurrent duplicates share a request.
 */
const inflightWordDetails = new Map<string, Promise<AiWordDetails>>();

async function requestWordDetails(term: string, signal?: AbortSignal): Promise<AiWordDetails> {
  const data = await postJson('/api/ai/word', { term }, undefined, signal);
  return parseAiWordDetails(data);
}

/**
 * Generate definition, IPA transcription, example and related words for
 * one term. Concurrent calls for the same term (case-insensitive) share
 * one request unless the caller passes an AbortSignal — cancellable
 * calls are never shared, so one caller's cancel cannot strand another.
 */
export function fetchWordDetails(term: string, signal?: AbortSignal): Promise<AiWordDetails> {
  if (signal) return requestWordDetails(term, signal);
  const key = normalizeTermKey(term);
  const existing = inflightWordDetails.get(key);
  if (existing) return existing;
  const pending = requestWordDetails(term);
  inflightWordDetails.set(key, pending);
  // Attached before the promise is returned, so cleanup runs before any
  // awaiter's continuation: a call made right after settle refetches.
  const cleanup = () => {
    if (inflightWordDetails.get(key) === pending) inflightWordDetails.delete(key);
  };
  void pending.then(cleanup, cleanup);
  return pending;
}

export type WordDetailsBatchItem =
  | { term: string; ok: true; details: AiWordDetails }
  | { term: string; ok: false; error: string };

export interface WordDetailsBatchOptions {
  /** Max simultaneous requests (default 3 — kind to free-tier rate limits). */
  concurrency?: number;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}

/**
 * Generate details for a list of bare terms (import AI-fill) with bounded
 * concurrency. Terms are deduped case-insensitively; each item resolves
 * independently so one bad term never loses the rest of the batch.
 * Aborting stops new requests; items never started resolve as cancelled.
 */
export async function fetchWordDetailsMany(
  terms: string[],
  options: WordDetailsBatchOptions = {},
): Promise<WordDetailsBatchItem[]> {
  const { concurrency = 3, signal, onProgress } = options;
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const term of terms) {
    const key = normalizeTermKey(term);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(term.trim());
  }
  const results: WordDetailsBatchItem[] = unique.map((term) => ({
    term,
    ok: false,
    error: 'Generation cancelled.',
  }));
  let nextIndex = 0;
  let completed = 0;
  async function worker(): Promise<void> {
    while (nextIndex < unique.length) {
      if (signal?.aborted) return;
      const index = nextIndex;
      nextIndex += 1;
      const term = unique[index]!;
      try {
        const details = await requestWordDetails(term, signal);
        results[index] = { term, ok: true, details };
      } catch (error) {
        results[index] = {
          term,
          ok: false,
          error:
            error instanceof AiError
              ? error.message
              : 'AI generation is unavailable right now. You can fill the form in manually.',
        };
      }
      completed += 1;
      onProgress?.(completed, unique.length);
    }
  }
  const workerCount = Math.max(1, Math.min(concurrency, unique.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

let scenarioCounter = 0;
function newScenarioId(): string {
  scenarioCounter += 1;
  const uuid = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : null;
  return uuid ?? `scenario-${Date.now()}-${scenarioCounter}`;
}

/** Validate + sanitize an AI scenarios payload against the known collections. */
export function parseAiScenarios(data: unknown, collectionIds: ReadonlySet<string>): PracticeScenario[] {
  if (!isRecord(data) || !Array.isArray(data.scenarios)) {
    throw new AiError('The AI returned an unexpected response. Please try again.');
  }
  const scenarios: PracticeScenario[] = [];
  for (const item of data.scenarios) {
    if (!isRecord(item)) continue;
    const kind = item.kind;
    const title = cleanString(item.title, 90);
    const description = cleanString(item.description, 320);
    if (
      typeof kind !== 'string' ||
      !(PRACTICE_KINDS as readonly string[]).includes(kind) ||
      !title ||
      !description
    ) {
      continue;
    }
    const collectionId = typeof item.collectionId === 'string' ? item.collectionId : undefined;
    scenarios.push({
      id: newScenarioId(),
      kind: kind as PracticeScenario['kind'],
      title,
      description,
      estimatedMinutes: 5,
      ...(collectionId && collectionIds.has(collectionId) ? { collectionId } : {}),
    });
    if (scenarios.length >= 6) break;
  }
  if (scenarios.length === 0) {
    throw new AiError('The AI could not build scenarios from your words yet. Add a few more words and retry.');
  }
  return scenarios;
}

/** Generate practice scenarios from the user's own words + collections. */
export async function fetchScenarios(
  words: VocabularyWord[],
  collections: Collection[],
): Promise<PracticeScenario[]> {
  const data = await postJson(
    '/api/ai/scenarios',
    {
      // Cap the payload: 40 words with 140-char definitions grounds three
      // scenarios without sending the whole library (the server trims to
      // the same limits as a second line of defence).
      words: words.slice(0, 40).map((word) => ({
        id: word.id,
        term: word.term,
        definition: word.definition.slice(0, 140),
        collectionId: word.collectionId,
      })),
      collections: collections.map((collection) => ({ id: collection.id, name: collection.name })),
    },
    'Practice scenarios are generated on the deployed site.',
  );
  return parseAiScenarios(data, new Set(collections.map((collection) => collection.id)));
}

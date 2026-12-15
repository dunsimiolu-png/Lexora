import type { VocabularyWord } from '../types/vocabulary';

/**
 * Pure helpers for Practice Centre exercises. Randomness is injected
 * (`rng`, default `Math.random`) so tests can be deterministic.
 */

export type Rng = () => number;

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Pick up to `count` distinct words at random. */
export function pickPracticeWords(
  words: VocabularyWord[],
  count: number,
  rng: Rng = Math.random,
): VocabularyWord[] {
  return shuffle(words, rng).slice(0, Math.max(0, count));
}

export interface MultipleChoice {
  /** Candidate terms, including the answer. */
  options: string[];
  answerIndex: number;
}

/**
 * Build an `optionCount`-way multiple-choice question: which term
 * matches this definition? Distractors are other words' terms.
 */
export function buildMultipleChoice(
  word: VocabularyWord,
  pool: VocabularyWord[],
  optionCount = 4,
  rng: Rng = Math.random,
): MultipleChoice {
  const distractors = shuffle(
    pool.filter((candidate) => candidate.id !== word.id),
    rng,
  )
    .map((candidate) => candidate.term)
    .filter((term, index, terms) => terms.indexOf(term) === index)
    .slice(0, optionCount - 1);
  const options = shuffle([word.term, ...distractors], rng);
  return { options, answerIndex: options.indexOf(word.term) };
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Blank the term out of its example sentence for fill-the-blank
 * exercises. Tries the term itself, then simple inflections
 * (`term+s`, `term+es`). Returns `found: false` when the sentence does
 * not contain a recognisable form — callers should skip such words.
 */
export function blankOutSentence(
  sentence: string,
  term: string,
): { masked: string; found: boolean } {
  const candidates = [term, `${term}s`, `${term}es`, term.replace(/e$/, '')].filter(Boolean);
  for (const candidate of candidates) {
    const pattern = new RegExp(escapeRegExp(candidate), 'i');
    if (pattern.test(sentence)) {
      return { masked: sentence.replace(pattern, '____'), found: true };
    }
  }
  return { masked: sentence, found: false };
}

/** Lowercase, trim, collapse whitespace, strip surrounding punctuation. */
export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

/** True when a typed guess matches the term (forgiving of case/punctuation). */
export function checkTypedAnswer(guess: string, term: string): boolean {
  return normalizeAnswer(guess) === normalizeAnswer(term);
}

export interface SentenceTile {
  /** Original token index — the identity used to judge ordering. */
  id: number;
  text: string;
}

export interface SentenceBuild {
  /** Shuffled tiles the learner taps into order. */
  tiles: SentenceTile[];
  /** Tile ids in the correct order. */
  answerIds: number[];
}

/** Whitespace tokens of a sentence (punctuation stays attached to words). */
export function sentenceTokens(sentence: string): string[] {
  return sentence.trim().split(/\s+/).filter(Boolean);
}

/**
 * Build a sentence-ordering exercise from an example sentence: its
 * tokens become tappable tiles, shuffled (never left in answer order
 * when the sentence has more than one token). Returns null for
 * sentences too short to order.
 */
export function buildSentenceTiles(sentence: string, rng: Rng = Math.random): SentenceBuild | null {
  const tokens = sentenceTokens(sentence);
  if (tokens.length < 2) return null;
  const ordered: SentenceTile[] = tokens.map((text, id) => ({ id, text }));
  let tiles = shuffle(ordered, rng);
  // Re-shuffle (bounded) so the tiles are not handed over pre-solved.
  for (let attempt = 0; attempt < 8 && tiles.every((tile, index) => tile.id === index); attempt += 1) {
    tiles = shuffle(ordered, rng);
  }
  return { tiles, answerIds: ordered.map((tile) => tile.id) };
}

/** True when placed tile ids match the correct sequence. */
export function checkSentenceOrder(placedIds: readonly number[], answerIds: readonly number[]): boolean {
  return placedIds.length === answerIds.length && placedIds.every((id, index) => id === answerIds[index]);
}

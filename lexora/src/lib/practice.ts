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

/**
 * Core domain types for Lexora.
 *
 * These types are deliberately storage-agnostic: today they describe the
 * sample dataset in `src/data/mockVocabulary.ts`, and later they can describe
 * rows returned from Supabase without changing the UI components.
 */

/** How well a word is known. Derived from `VocabularyWord.mastery` — see
 *  `getMasteryStatus` in the data layer — so a word's status can never
 *  disagree with its mastery percentage. */
export type MasteryStatus = 'new' | 'learning' | 'mastered';

/** Self-rating given to a word during a review session (Phase 5). */
export type ReviewRating = 'again' | 'good' | 'easy';

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'phrase';

/** A named group of words, e.g. "Executive Communication". */
export interface Collection {
  id: string;
  name: string;
  /** Short label for tight spaces such as table chips. */
  shortName: string;
  description: string;
}

/** One saved vocabulary item. */
export interface VocabularyWord {
  id: string;
  term: string;
  /** IPA pronunciation, e.g. "/ɪˈkwɪv.ə.kəl/". */
  phonetic: string;
  partOfSpeech: PartOfSpeech;
  definition: string;
  /** A real-context example sentence containing the word. */
  exampleSentence: string;
  synonyms: string[];
  /** Words the term naturally appears with, e.g. "equivocal stance". */
  collocations: string[];
  /** A near-synonym learners commonly confuse with this word. */
  confusingWith?: {
    term: string;
    note: string;
  };
  collectionId: string;
  /** 0–100. 0 means never practised ("new"); 80+ counts as mastered. */
  mastery: number;
  /** Whether spaced repetition currently considers this word due. */
  dueForReview: boolean;
  /** ISO date (yyyy-mm-dd) the word was added. */
  addedAt: string;
}

export type PracticeKind =
  | 'scenario-quiz'
  | 'word-arrangement'
  | 'fill-in-the-blank'
  | 'sentence-building';

/** A practice exercise built around real-world contexts. */
export interface PracticeScenario {
  id: string;
  kind: PracticeKind;
  title: string;
  description: string;
  estimatedMinutes: number;
  /** Collection the scenario draws its words from, if any. */
  collectionId?: string;
}

/** One day of study activity, used for the streak / weekly rhythm. */
export interface StudyDay {
  /** Short label, e.g. "Mon". */
  day: string;
  minutes: number;
  completed: boolean;
}

/** Aggregate counts derived from the word list by `getVocabularyStats`. */
export interface VocabularyStats {
  totalWords: number;
  newCount: number;
  learningCount: number;
  masteredCount: number;
  dueCount: number;
  /** masteredCount / totalWords, as a 0–1 fraction. */
  masteredRate: number;
  /** Mean mastery across all words, rounded to a whole number. */
  averageMastery: number;
}

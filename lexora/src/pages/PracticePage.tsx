import { useState } from 'react';
import { Check, Eye, Plus, RotateCcw, Target, Volume2, X } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import {
  blankOutSentence,
  buildMultipleChoice,
  buildSentenceTiles,
  checkSentenceOrder,
  checkTypedAnswer,
  pickPracticeWords,
  type MultipleChoice,
  type SentenceBuild,
} from '../lib/practice';
import { isSpeechSynthesisSupported, speakText } from '../utils/pronounce';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Practice Centre: self-marked exercises generated from the user's own
 * words — multiple choice, type-the-word, fill-the-blank, and
 * sentence-building (tap the example sentence back into order).
 * Missed words are re-queued once within the same session so practice
 * trains rather than samples. Practice never touches review schedules;
 * the flashcard session remains the only scheduler driver.
 */

export type PracticeMode = 'choice' | 'type' | 'blank' | 'build';

interface Question {
  word: VocabularyWord;
  choice?: MultipleChoice;
  maskedSentence?: string;
  build?: SentenceBuild;
}

const SESSION_SIZE = 10;
/** A word gets at most this many attempts per practice session. */
const MAX_ATTEMPTS = 2;

function buildQuestion(word: VocabularyWord, mode: PracticeMode, pool: VocabularyWord[]): Question {
  if (mode === 'choice' && pool.length >= 2) {
    return { word, choice: buildMultipleChoice(word, pool) };
  }
  if (mode === 'blank') {
    return { word, maskedSentence: blankOutSentence(word.exampleSentence, word.term).masked };
  }
  if (mode === 'build') {
    return { word, build: buildSentenceTiles(word.exampleSentence) ?? undefined };
  }
  return { word };
}

function buildQuestions(words: VocabularyWord[], mode: PracticeMode): Question[] {
  if (mode === 'blank') {
    return pickPracticeWords(words, SESSION_SIZE * 2)
      .filter((word) => blankOutSentence(word.exampleSentence, word.term).found)
      .slice(0, SESSION_SIZE)
      .map((word) => buildQuestion(word, mode, words));
  }
  if (mode === 'build') {
    return pickPracticeWords(words, words.length)
      .flatMap((word) => {
        const build = buildSentenceTiles(word.exampleSentence);
        return build ? [{ word, build }] : [];
      })
      .slice(0, SESSION_SIZE);
  }
  // choice with fewer than 2 words cannot offer distractors —
  // buildQuestion falls back to a typed question for those.
  return pickPracticeWords(words, SESSION_SIZE).map((word) => buildQuestion(word, mode, words));
}

const MODES: { id: PracticeMode; label: string; hint: string }[] = [
  { id: 'choice', label: 'Multiple choice', hint: 'Match the term to its definition' },
  { id: 'type', label: 'Type the word', hint: 'Recall the term from its definition' },
  { id: 'blank', label: 'Fill the blank', hint: 'Complete the example sentence' },
  { id: 'build', label: 'Build the sentence', hint: 'Tap the words back into order' },
];

interface SessionState {
  mode: PracticeMode;
  nonce: number;
  queue: Question[];
  targetedCount: number;
  index: number;
  attempts: Record<string, number>;
  missedIds: string[];
  firstTryCorrect: number;
}

interface PracticePageProps {
  words: VocabularyWord[];
  /** Mode to open with (e.g. launched from a Dashboard scenario). */
  initialMode?: PracticeMode;
  /** Label for a scoped session (a collection name or scenario title). */
  scopeLabel?: string;
  onExit: () => void;
  onAddWord: () => void;
  onOpenWord: (wordId: string) => void;
}

export function PracticePage({
  words,
  initialMode = 'choice',
  scopeLabel,
  onExit,
  onAddWord,
  onOpenWord,
}: PracticePageProps) {
  const createSession = (mode: PracticeMode, nonce: number): SessionState => {
    const queue = buildQuestions(words, mode);
    return {
      mode,
      nonce,
      queue,
      targetedCount: queue.length,
      index: 0,
      attempts: {},
      missedIds: [],
      firstTryCorrect: 0,
    };
  };

  const [session, setSession] = useState<SessionState>(() => createSession(initialMode, 0));
  const mode = session.mode;
  const questions = session.queue;
  const index = session.index;
  const [selected, setSelected] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [placedIds, setPlacedIds] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [lastWasCorrect, setLastWasCorrect] = useState(false);

  const finished = index >= questions.length;
  const question = questions[index];
  const progress = questions.length === 0 ? 100 : Math.round((index / questions.length) * 100);
  const retriesPending = questions
    .slice(index + 1)
    .filter((item) => session.missedIds.includes(item.word.id)).length;

  function resetTransients() {
    setSelected(null);
    setTyped('');
    setPlacedIds([]);
    setChecked(false);
    setLastWasCorrect(false);
  }

  function restart(nextMode: PracticeMode = mode) {
    setSession(createSession(nextMode, session.nonce + 1));
    resetTransients();
  }

  function answerIsCorrect(chosenIndex: number | null): boolean {
    if (!question) return false;
    if (mode === 'choice' && question.choice) return chosenIndex === question.choice.answerIndex;
    if (mode === 'build' && question.build)
      return checkSentenceOrder(placedIds, question.build.answerIds);
    return checkTypedAnswer(typed, question.word.term);
  }

  function check(chosenIndex: number | null = null) {
    if (checked || !question) return;
    const correct = answerIsCorrect(chosenIndex);
    setSelected(chosenIndex);
    setChecked(true);
    setLastWasCorrect(correct);
    const wordId = question.word.id;
    setSession((previous) => {
      const attempts = { ...previous.attempts, [wordId]: (previous.attempts[wordId] ?? 0) + 1 };
      const isFirstAttempt = previous.attempts[wordId] === undefined;
      return {
        ...previous,
        attempts,
        firstTryCorrect: previous.firstTryCorrect + (isFirstAttempt && correct ? 1 : 0),
        missedIds:
          isFirstAttempt && !correct && !previous.missedIds.includes(wordId)
            ? [...previous.missedIds, wordId]
            : previous.missedIds,
      };
    });
  }

  function next() {
    if (!question) return;
    const wordId = question.word.id;
    const attemptsUsed = session.attempts[wordId] ?? 0;
    if (!lastWasCorrect && attemptsUsed < MAX_ATTEMPTS) {
      const retry = buildQuestion(question.word, mode, words);
      setSession((previous) => ({
        ...previous,
        queue: [...previous.queue, retry],
        index: previous.index + 1,
      }));
    } else {
      setSession((previous) => ({ ...previous, index: previous.index + 1 }));
    }
    resetTransients();
  }

  function toggleTile(tileId: number) {
    if (checked) return;
    setPlacedIds((previous) =>
      previous.includes(tileId) ? previous.filter((id) => id !== tileId) : [...previous, tileId],
    );
  }

  const missedWords = session.missedIds
    .map((id) => words.find((word) => word.id === id))
    .filter((word): word is VocabularyWord => word !== undefined);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Practice Centre"
        subtitle={
          scopeLabel
            ? `Quick exercises from ${scopeLabel}. Practice is for recall training — it does not change your review schedule.`
            : 'Quick exercises built from your own words. Practice is for recall training — it does not change your review schedule.'
        }
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Exercise type">
        {MODES.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={mode === option.id}
            onClick={() => {
              if (option.id !== mode) restart(option.id);
            }}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${
              mode === option.id
                ? 'bg-lexora-fill text-white'
                : 'border border-border-subtle bg-surface text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {questions.length === 0 ? (
        <section className="rounded-2xl border border-border-subtle bg-surface p-8 text-center shadow-card">
          <Target aria-hidden="true" className="mx-auto size-8 text-ink-muted" />
          <p className="mt-3 font-bold text-ink-primary">No words available for this exercise yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-secondary">
            {mode === 'blank'
              ? 'Fill-the-blank needs words whose example sentence contains the word itself. Add one with an example, or pick another exercise.'
              : mode === 'build'
                ? 'Building sentences needs words with an example sentence of at least two words. Add one, or pick another exercise.'
                : 'Add some words first, then come back to practice.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button variant="primary" icon={Plus} onClick={onAddWord}>
              Add a word
            </Button>
            <Button variant="secondary" onClick={onExit}>
              Back to Dashboard
            </Button>
          </div>
        </section>
      ) : finished ? (
        <section className="rounded-2xl border border-border-subtle bg-surface p-8 text-center shadow-card">
          <h2 className="text-xl font-extrabold text-ink-primary">
            {session.firstTryCorrect} of {session.targetedCount} correct first try
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            {Math.round((session.firstTryCorrect / Math.max(1, session.targetedCount)) * 100)}% on{' '}
            {MODES.find((option) => option.id === mode)?.label.toLowerCase()}. Keep going — the
            review session is where scheduling happens.
          </p>
          {missedWords.length > 0 ? (
            <div className="mx-auto mt-5 max-w-md text-left">
              <h3 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                Worth another look
              </h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {missedWords.map((word) => (
                  <li key={word.id}>
                    <button
                      type="button"
                      onClick={() => onOpenWord(word.id)}
                      className="rounded-full border border-border-subtle bg-lexora-bg px-3 py-1.5 text-sm font-bold text-ink-primary transition-colors hover:border-lexora hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                    >
                      {word.term}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="primary" icon={RotateCcw} onClick={() => restart()}>
              Practise again
            </Button>
            <Button variant="secondary" onClick={onExit}>
              Back to Dashboard
            </Button>
          </div>
        </section>
      ) : (
        question && (
          <section
            key={`${session.nonce}-${index}`}
            aria-label={`Question ${index + 1} of ${questions.length}`}
            className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
          >
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-bold text-ink-secondary">
                Question {index + 1} of {questions.length}
                {retriesPending > 0 ? (
                  <span className="text-ink-muted"> · {retriesPending} to revisit</span>
                ) : null}
              </p>
              <p className="text-sm font-bold text-ink-secondary">Score {session.firstTryCorrect}</p>
            </div>
            <ProgressBar
              value={progress}
              label={`Practice progress: question ${index + 1} of ${questions.length}`}
              className="mt-3"
            />

            {mode === 'choice' && question.choice && (
              <div className="mt-6">
                <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Which word means this?
                </h2>
                <p className="mt-2 max-w-prose text-lg font-semibold text-ink-primary">
                  {question.word.definition}
                </p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {question.choice.options.map((option, optionIndex) => {
                    const isAnswer = optionIndex === question.choice?.answerIndex;
                    const isChosen = selected === optionIndex;
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={checked}
                        onClick={() => check(optionIndex)}
                        aria-label={`${option}${checked && isAnswer ? ' (correct answer)' : ''}`}
                        className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-left font-bold transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${
                          checked && isAnswer
                            ? 'border-lexora-success bg-lexora-success-soft text-ink-primary'
                            : checked && isChosen
                              ? 'border-lexora-error bg-lexora-error-soft text-ink-primary'
                              : 'border-border-subtle bg-surface text-ink-primary hover:border-lexora'
                        }`}
                      >
                        {checked && isAnswer ? (
                          <Check aria-hidden="true" className="size-4 shrink-0 text-success-ink" />
                        ) : checked && isChosen ? (
                          <X aria-hidden="true" className="size-4 shrink-0 text-error-ink" />
                        ) : null}
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {mode === 'type' && (
              <form
                className="mt-6"
                onSubmit={(event) => {
                  event.preventDefault();
                  check();
                }}
              >
                <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Type the word that means this
                </h2>
                <p className="mt-2 max-w-prose text-lg font-semibold text-ink-primary">
                  {question.word.definition}
                </p>
                <p className="mt-1 text-sm text-ink-secondary">
                  {[question.word.phonetic, question.word.partOfSpeech].filter(Boolean).join(' · ')}
                </p>
                <div className="mt-4 flex max-w-md flex-col gap-2 sm:flex-row">
                  <input
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    disabled={checked}
                    aria-label="Your answer"
                    placeholder="Type the word…"
                    autoFocus
                    className="w-full rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-ink-primary focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:opacity-60"
                  />
                  <Button type="submit" variant="primary" disabled={checked || typed.trim() === ''}>
                    Check
                  </Button>
                </div>
              </form>
            )}

            {mode === 'choice' && !question.choice && (
              <form
                className="mt-6"
                onSubmit={(event) => {
                  event.preventDefault();
                  check();
                }}
              >
                <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Type the word that means this
                </h2>
                <p className="mt-2 max-w-prose text-lg font-semibold text-ink-primary">
                  {question.word.definition}
                </p>
                <div className="mt-4 flex max-w-md flex-col gap-2 sm:flex-row">
                  <input
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    disabled={checked}
                    aria-label="Your answer"
                    placeholder="Type the word…"
                    autoFocus
                    className="w-full rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-ink-primary focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:opacity-60"
                  />
                  <Button type="submit" variant="primary" disabled={checked || typed.trim() === ''}>
                    Check
                  </Button>
                </div>
              </form>
            )}

            {mode === 'blank' && (
              <form
                className="mt-6"
                onSubmit={(event) => {
                  event.preventDefault();
                  check();
                }}
              >
                <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Fill the blank with the missing word
                </h2>
                <p className="mt-2 max-w-prose text-lg font-semibold text-ink-primary">
                  {question.maskedSentence}
                </p>
                <div className="mt-4 flex max-w-md flex-col gap-2 sm:flex-row">
                  <input
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    disabled={checked}
                    aria-label="Your answer"
                    placeholder="Type the missing word…"
                    autoFocus
                    className="w-full rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-ink-primary focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:opacity-60"
                  />
                  <Button type="submit" variant="primary" disabled={checked || typed.trim() === ''}>
                    Check
                  </Button>
                </div>
              </form>
            )}

            {mode === 'build' && question.build && (
              <div className="mt-6">
                <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Put the example sentence in order
                </h2>
                <p className="mt-2 max-w-prose text-lg font-semibold text-ink-primary">
                  {question.word.definition}
                </p>
                <p className="mt-1 text-sm text-ink-secondary">
                  {[question.word.phonetic, question.word.partOfSpeech, question.word.term]
                    .filter(Boolean)
                    .join(' · ')}
                </p>

                <div
                  aria-label="Your sentence so far"
                  className="mt-5 flex min-h-12 flex-wrap items-center gap-2 rounded-xl border border-dashed border-border-subtle bg-lexora-bg px-3 py-2.5"
                >
                  {placedIds.length === 0 ? (
                    <span className="text-sm text-ink-muted">Tap tiles below to build the sentence</span>
                  ) : (
                    placedIds.map((tileId) => {
                      const tile = question.build!.tiles.find((item) => item.id === tileId);
                      return (
                        <button
                          key={tileId}
                          type="button"
                          disabled={checked}
                          onClick={() => toggleTile(tileId)}
                          aria-label={`Remove “${tile?.text}” from your sentence`}
                          className="rounded-lg bg-lexora-fill px-3 py-1.5 text-sm font-bold text-white transition-colors hover:bg-lexora-pressed focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:opacity-70"
                        >
                          {tile?.text}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2" aria-label="Word tiles">
                  {question.build.tiles
                    .filter((tile) => !placedIds.includes(tile.id))
                    .map((tile) => (
                      <button
                        key={tile.id}
                        type="button"
                        disabled={checked}
                        onClick={() => toggleTile(tile.id)}
                        aria-label={`Place “${tile.text}”`}
                        className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-sm font-bold text-ink-primary transition-colors hover:border-lexora hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:opacity-50"
                      >
                        {tile.text}
                      </button>
                    ))}
                </div>

                {!checked ? (
                  <div className="mt-5">
                    <Button
                      variant="primary"
                      disabled={placedIds.length !== question.build.tiles.length}
                      onClick={() => check()}
                    >
                      Check sentence
                    </Button>
                  </div>
                ) : null}
              </div>
            )}

            {checked && (
              <div className="mt-6 border-t border-border-subtle pt-4" role="status">
                <p className="flex items-center gap-2 font-bold">
                  {answerIsCorrect(selected) ? (
                    <>
                      <Check aria-hidden="true" className="size-5 text-success-ink" />
                      <span className="text-ink-primary">Correct — well recalled.</span>
                    </>
                  ) : (
                    <>
                      <X aria-hidden="true" className="size-5 text-error-ink" />
                      <span className="text-ink-primary">
                        Not quite — the word is{' '}
                        <span className="font-extrabold">{question.word.term}</span>.
                      </span>
                    </>
                  )}
                </p>
                <p className="mt-2 flex items-start gap-2 text-sm text-ink-secondary">
                  <Eye aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {question.word.definition} “{question.word.exampleSentence}”
                  </span>
                  {isSpeechSynthesisSupported() && question.word.exampleSentence ? (
                    <button
                      type="button"
                      onClick={() => speakText(question.word.exampleSentence)}
                      aria-label={`Listen to the example sentence for ${question.word.term}`}
                      className="inline-flex shrink-0 items-center gap-1 text-[11px] font-extrabold tracking-wider text-lexora uppercase transition-colors hover:text-lexora-dark focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                    >
                      <Volume2 size={12} strokeWidth={2.5} aria-hidden="true" />
                      Listen
                    </button>
                  ) : null}
                </p>
                <div className="mt-4">
                  <Button variant="primary" onClick={next}>
                    {index + 1 === questions.length && lastWasCorrect ? 'See results' : 'Next question'}
                  </Button>
                </div>
              </div>
            )}
          </section>
        )
      )}
    </div>
  );
}

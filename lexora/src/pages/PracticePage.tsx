import { useMemo, useState } from 'react';
import { Check, Eye, RotateCcw, Target, X } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import {
  blankOutSentence,
  buildMultipleChoice,
  checkTypedAnswer,
  pickPracticeWords,
  type MultipleChoice,
} from '../lib/practice';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Practice Centre: self-marked exercises generated from the user's own
 * words — multiple choice (term from definition), type-the-word
 * (definition → term), and fill-the-blank (term hidden in its example
 * sentence). Practice does not touch review schedules; the flashcard
 * review session remains the only scheduler driver.
 */

type PracticeMode = 'choice' | 'type' | 'blank';

interface Question {
  word: VocabularyWord;
  choice?: MultipleChoice;
  maskedSentence?: string;
}

const SESSION_SIZE = 10;

function buildQuestions(words: VocabularyWord[], mode: PracticeMode): Question[] {
  if (mode === 'blank') {
    return pickPracticeWords(words, SESSION_SIZE * 2)
      .flatMap((word) => {
        const { masked, found } = blankOutSentence(word.exampleSentence, word.term);
        return found ? [{ word, maskedSentence: masked }] : [];
      })
      .slice(0, SESSION_SIZE);
  }
  const picked = pickPracticeWords(words, SESSION_SIZE);
  if (mode === 'choice') {
    return picked.map((word) => ({ word, choice: buildMultipleChoice(word, words) }));
  }
  return picked.map((word) => ({ word }));
}

const MODES: { id: PracticeMode; label: string; hint: string }[] = [
  { id: 'choice', label: 'Multiple choice', hint: 'Match the term to its definition' },
  { id: 'type', label: 'Type the word', hint: 'Recall the term from its definition' },
  { id: 'blank', label: 'Fill the blank', hint: 'Complete the example sentence' },
];

interface PracticePageProps {
  words: VocabularyWord[];
  onExit: () => void;
}

export function PracticePage({ words, onExit }: PracticePageProps) {
  // One state object for the current session: changing mode or
  // restarting replaces it, which legitimately rebuilds questions.
  const [session, setSession] = useState<{ mode: PracticeMode; nonce: number }>({
    mode: 'choice',
    nonce: 0,
  });
  const mode = session.mode;
  const questions = useMemo(() => buildQuestions(words, session.mode), [words, session]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(0);
  const finished = index >= questions.length;
  const question = questions[index];

  function restart(nextMode: PracticeMode = mode) {
    setSession({ mode: nextMode, nonce: session.nonce + 1 });
    setIndex(0);
    setSelected(null);
    setTyped('');
    setChecked(false);
    setCorrect(0);
  }

  function answerIsCorrect(chosenIndex: number | null): boolean {
    if (!question) return false;
    if (mode === 'choice') return chosenIndex === question.choice?.answerIndex;
    return checkTypedAnswer(typed, question.word.term);
  }

  function check(chosenIndex: number | null = null) {
    if (checked || !question) return;
    setSelected(chosenIndex);
    setChecked(true);
    if (answerIsCorrect(chosenIndex)) setCorrect((count) => count + 1);
  }

  function next() {
    setIndex((current) => current + 1);
    setSelected(null);
    setTyped('');
    setChecked(false);
  }

  const progress = questions.length === 0 ? 100 : Math.round((index / questions.length) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Practice Centre"
        subtitle="Quick exercises built from your own words. Practice is for recall training — it does not change your review schedule."
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Exercise type">
        {MODES.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={mode === option.id}
            onClick={() => restart(option.id)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${
              mode === option.id
                ? 'bg-lexora text-white'
                : 'border border-border-subtle bg-surface text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {questions.length === 0 ? (
        <section className="rounded-2xl border border-border-subtle bg-surface p-8 text-center">
          <Target aria-hidden="true" className="mx-auto size-8 text-ink-muted" />
          <p className="mt-3 font-bold text-ink-primary">No words available for this exercise yet</p>
          <p className="mt-1 text-sm text-ink-secondary">
            {mode === 'blank'
              ? 'Fill-the-blank needs example sentences that contain the word itself.'
              : 'Add some words first, then come back to practice.'}
          </p>
          <div className="mt-5">
            <Button variant="primary" onClick={onExit}>
              Back to Dashboard
            </Button>
          </div>
        </section>
      ) : finished ? (
        <section className="rounded-2xl border border-border-subtle bg-surface p-8 text-center">
          <h2 className="text-xl font-extrabold text-ink-primary">
            {correct} of {questions.length} correct
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            {Math.round((correct / questions.length) * 100)}% on{' '}
            {MODES.find((option) => option.id === mode)?.label.toLowerCase()}. Keep going — the
            review session is where scheduling happens.
          </p>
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
            className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm"
          >
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-bold text-ink-secondary">
                Question {index + 1} of {questions.length}
              </p>
              <p className="text-sm font-bold text-ink-secondary">Score {correct}</p>
            </div>
            <ProgressBar
              value={progress}
              label={`Practice progress: question ${index + 1} of ${questions.length}`}
              className="mt-3"
            />

            {mode === 'choice' && (
              <div className="mt-6">
                <p className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Which word means this?
                </p>
                <p className="mt-2 text-lg font-semibold text-ink-primary">
                  {question.word.definition}
                </p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {question.choice?.options.map((option, optionIndex) => {
                    const isAnswer = optionIndex === question.choice?.answerIndex;
                    const isChosen = selected === optionIndex;
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={checked}
                        onClick={() => check(optionIndex)}
                        aria-label={`${option}${checked && isAnswer ? ' (correct answer)' : ''}`}
                        className={`rounded-xl border px-4 py-3 text-left font-bold transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${
                          checked && isAnswer
                            ? 'border-lexora-success bg-lexora-success-soft text-ink-primary'
                            : checked && isChosen
                              ? 'border-lexora-error bg-lexora-error-soft text-ink-primary'
                              : 'border-border-subtle bg-surface text-ink-primary hover:border-lexora'
                        }`}
                      >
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
                <p className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Type the word that means this
                </p>
                <p className="mt-2 text-lg font-semibold text-ink-primary">
                  {question.word.definition}
                </p>
                <p className="mt-1 text-sm text-ink-secondary">
                  {question.word.phonetic} · {question.word.partOfSpeech}
                </p>
                <div className="mt-4 flex max-w-md gap-2">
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
                <p className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Fill the blank with the missing word
                </p>
                <p className="mt-2 text-lg font-semibold text-ink-primary">
                  {question.maskedSentence}
                </p>
                <div className="mt-4 flex max-w-md gap-2">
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

            {checked && (
              <div className="mt-6 border-t border-border-subtle pt-4" role="status">
                <p className="flex items-center gap-2 font-bold">
                  {answerIsCorrect(selected) ? (
                    <>
                      <Check aria-hidden="true" className="size-5 text-lexora-success" />
                      <span className="text-ink-primary">Correct — well recalled.</span>
                    </>
                  ) : (
                    <>
                      <X aria-hidden="true" className="size-5 text-lexora-error" />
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
                </p>
                <div className="mt-4">
                  <Button variant="primary" onClick={next}>
                    {index + 1 === questions.length ? 'See results' : 'Next question'}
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

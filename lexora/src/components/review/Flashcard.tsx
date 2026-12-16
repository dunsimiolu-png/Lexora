import { useState } from 'react';
import { ChevronDown, Eye, Volume2 } from 'lucide-react';
import { isDue, getCardStatus } from '../../lib/reviewScheduler';
import { isSpeechSynthesisSupported, speakTerm, speakText } from '../../utils/pronounce';
import { playReveal } from '../../utils/sound';
import { formatDateTime } from '../../utils/formatDateTime';
import { StatusPill } from '../ui/StatusPill';
import { PronounceCheckButton } from '../ui/PronounceCheckButton';
import type { VocabularyWord } from '../../types/vocabulary';

/**
 * Example sentence with the term highlighted at its first occurrence
 * (case-insensitive). Words whose example lacks the term (typos,
 * inflections) render as plain text — never a broken highlight.
 */
function HighlightedExample({ sentence, term }: { sentence: string; term: string }) {
  const index = sentence.toLowerCase().indexOf(term.toLowerCase());
  if (index === -1 || term.trim() === '') return <>{sentence}</>;
  return (
    <>
      {sentence.slice(0, index)}
      <mark className="rounded bg-lexora-yellow-soft px-0.5 font-bold text-ink-primary">
        {sentence.slice(index, index + term.length)}
      </mark>
      {sentence.slice(index + term.length)}
    </>
  );
}

/** One-line scheduling context for the card front. */
function scheduleHeadline(word: VocabularyWord, now: Date): string {
  const { schedule } = word;
  if (schedule.state === 'new') return 'New card';
  if (isDue(schedule, now)) return 'Due now';
  if (schedule.state === 'learning' || schedule.state === 'relearning') return 'Learning step';
  return 'Review card';
}

interface FlashcardProps {
  word: VocabularyWord;
  collectionName?: string;
  revealed: boolean;
  onShowAnswer: () => void;
}

/**
 * The review flashcard (Phase 6): active recall, Anki-style. Before
 * reveal the target word is shown and the meaning is covered — the
 * learner thinks of the definition, then reveals the answer face with
 * the full entry. Scheduling numbers stay in collapsed details.
 */
export function Flashcard({ word, collectionName, revealed, onShowAnswer }: FlashcardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const { schedule } = word;
  const now = new Date();
  const speechSupported = isSpeechSynthesisSupported();

  const titleBlock = (
    <div className="mt-8 text-center">
      <p className="text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">{word.term}</p>
      {[word.phonetic, word.partOfSpeech].filter(Boolean).length > 0 && (
        <p className="mt-2 text-sm text-ink-secondary">
          {[word.phonetic, word.partOfSpeech].filter(Boolean).join(' · ')}
        </p>
      )}
      <div className="mt-3 flex justify-center">
        <PronounceCheckButton term={word.term} />
      </div>
    </div>
  );

  return (
    <section
      aria-label={revealed ? 'Card answer' : 'Card question'}
      className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={getCardStatus(schedule)} />
          <span className="text-xs font-medium text-ink-secondary">{scheduleHeadline(word, now)}</span>
          {collectionName && (
            <span className="text-xs text-ink-secondary">{collectionName}</span>
          )}
        </div>
        {speechSupported && revealed && (
          <button
            type="button"
            onClick={() => speakTerm(word.term)}
            aria-label={`Pronounce ${word.term}`}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-lexora transition hover:bg-lexora-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lexora"
          >
            <Volume2 aria-hidden="true" className="h-4 w-4" />
            Pronounce
          </button>
        )}
      </div>

      {revealed ? (
        titleBlock
      ) : (
        <div className="animate-card-in mt-6 text-center motion-reduce:animate-none">
          {titleBlock}
          {word.partOfSpeech && (
            <p className="mt-1 text-sm text-ink-secondary">{word.partOfSpeech}</p>
          )}
          {word.exampleSentence && (
            <div className="mx-auto mt-6 max-w-xl rounded-xl bg-lexora-bg p-4 text-left">
              <p className="text-xs font-extrabold tracking-wider text-lexora uppercase">
                In context
              </p>
              <p className="mt-1.5 text-base leading-relaxed text-ink-primary">
                <HighlightedExample sentence={word.exampleSentence} term={word.term} />
              </p>
            </div>
          )}
          <div className="mx-auto mt-6 max-w-xl rounded-xl border border-dashed border-border-subtle bg-lexora-bg p-4 text-left">
            <p className="text-xs font-extrabold tracking-wider text-lexora uppercase">
              Meaning — covered
            </p>
            <p className="mt-1.5 text-base leading-relaxed text-ink-secondary" aria-hidden="true">
              {'•'.repeat(Math.max(8, Math.min(28, (word.definition || '').length || 12)))}
            </p>
            <p className="sr-only">Definition hidden until you reveal the answer.</p>
          </div>
          <p className="mt-4 text-sm text-ink-secondary">
            What does this word mean? Think, then check your answer.
          </p>
        </div>
      )}

      {revealed ? (
        <div className="animate-card-in mt-8 border-t border-border-subtle pt-6 motion-reduce:animate-none">
          <dl className="space-y-5">
            <div>
              <dt className="flex items-center gap-2 text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                Definition
                {speechSupported && word.definition && (
                  <button
                    type="button"
                    onClick={() => speakText(word.definition)}
                    aria-label={`Listen to the definition of ${word.term}`}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-lexora normal-case transition hover:bg-lexora-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lexora"
                  >
                    <Volume2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Listen
                  </button>
                )}
              </dt>
              <dd className="mt-1.5 text-base leading-relaxed text-ink-primary">{word.definition}</dd>
            </div>
            {word.exampleSentence && (
              <div>
                <dt className="flex items-center gap-2 text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                  Example
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => speakText(word.exampleSentence)}
                      aria-label={`Listen to the example sentence for ${word.term}`}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-lexora normal-case transition hover:bg-lexora-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lexora"
                    >
                      <Volume2 aria-hidden="true" className="h-3.5 w-3.5" />
                      Listen
                    </button>
                  )}
                </dt>
                <dd className="mt-1.5 text-base leading-relaxed text-ink-primary">
                  <HighlightedExample sentence={word.exampleSentence} term={word.term} />
                </dd>
              </div>
            )}
            {word.synonyms.length > 0 && (
              <div>
                <dt className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                  Synonyms
                </dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {word.synonyms.map((synonym, synonymIndex) => (
                    <span
                      key={`${synonym}-${synonymIndex}`}
                      className="rounded-full bg-lexora-bg px-2.5 py-1 text-xs font-medium text-ink-primary"
                    >
                      {synonym}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {word.collocations.length > 0 && (
              <div>
                <dt className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                  Collocations
                </dt>
                <dd className="mt-1.5 text-sm text-ink-primary">{word.collocations.join(' · ')}</dd>
              </div>
            )}
            {word.confusingWith?.term && word.confusingWith?.note && (
              <div className="rounded-xl bg-lexora-yellow-soft p-4">
                <dt className="text-xs font-semibold tracking-wide text-amber-ink uppercase">
                  Don&apos;t confuse with “{word.confusingWith.term}”
                </dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-ink-primary">
                  {word.confusingWith.note}
                </dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            onClick={() => setShowDetails((previous) => !previous)}
            aria-expanded={showDetails}
            className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-lexora transition hover:text-lexora-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lexora"
          >
            Scheduling details
            <ChevronDown
              aria-hidden="true"
              className={`h-4 w-4 transition-transform ${showDetails ? 'rotate-180' : ''}`}
            />
          </button>
          {showDetails && (
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-lexora-bg p-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-ink-secondary">State</dt>
                <dd className="mt-0.5 font-medium text-ink-primary capitalize">{schedule.state}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Interval</dt>
                <dd className="mt-0.5 font-medium text-ink-primary">
                  {schedule.intervalDays === 0
                    ? 'Learning step'
                    : `${schedule.intervalDays}d`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Ease factor</dt>
                <dd className="mt-0.5 font-medium text-ink-primary">{schedule.easeFactor.toFixed(2)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Repetitions</dt>
                <dd className="mt-0.5 font-medium text-ink-primary">{schedule.repetitions}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Lapses</dt>
                <dd className="mt-0.5 font-medium text-ink-primary">{schedule.lapses}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Last reviewed</dt>
                <dd className="mt-0.5 font-medium text-ink-primary">
                  {formatDateTime(schedule.lastReviewedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-secondary">Scheduled</dt>
                <dd className="mt-0.5 font-medium text-ink-primary">
                  {schedule.dueAt ? formatDateTime(schedule.dueAt) : 'Not scheduled yet'}
                </dd>
              </div>
            </dl>
          )}
        </div>
      ) : (
        <div className="mt-10 border-t border-border-subtle pt-6 text-center">
          <p className="text-sm text-ink-secondary">
            Think of the word, then check your answer.
          </p>
          <button
            type="button"
            onClick={() => {
              playReveal();
              onShowAnswer();
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lexora-fill px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-lexora-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lexora"
          >
            <Eye aria-hidden="true" className="h-4 w-4" />
            Show answer
          </button>
          <p className="mt-3 hidden text-xs text-ink-secondary sm:block">or press Space</p>
        </div>
      )}
    </section>
  );
}

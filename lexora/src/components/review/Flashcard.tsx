import { useState } from 'react';
import { ChevronDown, Eye, Volume2 } from 'lucide-react';
import { isDue, getCardStatus } from '../../lib/reviewScheduler';
import { isSpeechSynthesisSupported, speakTerm } from '../../utils/pronounce';
import { formatDateTime } from '../../utils/formatDateTime';
import { StatusPill } from '../ui/StatusPill';
import type { VocabularyWord } from '../../types/vocabulary';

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
 * The review flashcard (Phase 6): term-first recall attempt, then the
 * answer face — definition/example/original-use context up front, and the
 * raw scheduling numbers tucked into collapsed details so they inform
 * without distracting from recall.
 */
export function Flashcard({ word, collectionName, revealed, onShowAnswer }: FlashcardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const { schedule } = word;
  const now = new Date();
  const speechSupported = isSpeechSynthesisSupported();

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
        {speechSupported && (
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

      <div className="mt-8 text-center">
        <p className="text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">{word.term}</p>
        <p className="mt-2 text-sm text-ink-secondary">
          {word.phonetic} · {word.partOfSpeech}
        </p>
      </div>

      {revealed ? (
        <div className="animate-card-in mt-8 border-t border-border-subtle pt-6 motion-reduce:animate-none">
          <dl className="space-y-5">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                Definition
              </dt>
              <dd className="mt-1.5 text-base leading-relaxed text-ink-primary">{word.definition}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                Example
              </dt>
              <dd className="mt-1.5 text-base leading-relaxed text-ink-primary">{word.exampleSentence}</dd>
            </div>
            {word.synonyms.length > 0 && (
              <div>
                <dt className="text-xs font-semibold tracking-wide text-ink-secondary uppercase">
                  Synonyms
                </dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {word.synonyms.map((synonym) => (
                    <span
                      key={synonym}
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
            {word.confusingWith && (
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
            Recall the meaning, then check your answer.
          </p>
          <button
            type="button"
            onClick={onShowAnswer}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lexora px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-lexora-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lexora"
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

import { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Eye,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StatusPill } from '../components/ui/StatusPill';
import {
  applyReviewRating,
  getCollectionById,
  getMasteryStatus,
  reviewRatingDeltas,
} from '../data/mockVocabulary';
import type { ReviewRating, VocabularyWord } from '../types/vocabulary';
import { highlightTerm } from '../utils/highlightTerm';
import { isSpeechSynthesisSupported, speakTerm } from '../utils/pronounce';

export interface ReviewPageProps {
  words: VocabularyWord[];
  /** Records one self-rating in App state (mastery updates everywhere). */
  onRate: (wordId: string, rating: ReviewRating) => void;
  onExit: () => void;
}

interface ReviewResult {
  wordId: string;
  term: string;
  rating: ReviewRating;
  masteryBefore: number;
  masteryAfter: number;
}

interface RatingMeta {
  label: string;
  icon: LucideIcon;
  classes: string;
}

const ratingMeta: Record<ReviewRating, RatingMeta> = {
  again: {
    label: 'Again',
    icon: RotateCcw,
    classes:
      'border-lexora-error/30 bg-lexora-error-soft text-lexora-error hover:brightness-[0.97]',
  },
  good: {
    label: 'Good',
    icon: Check,
    classes:
      'border-lexora-success/30 bg-lexora-success-soft text-lexora-success hover:brightness-[0.97]',
  },
  easy: {
    label: 'Easy',
    icon: Sparkles,
    classes:
      'border-lexora-yellow/50 bg-lexora-yellow-soft text-amber-ink hover:brightness-[0.97]',
  },
};

const ratingOrder: ReviewRating[] = ['again', 'good', 'easy'];

/**
 * Review session (Phase 5): work through the words that were due when the
 * session started. The queue is snapshotted on mount so rating a word
 * (which may clear its due flag) never disturbs the session order.
 * Ratings apply immediately via `onRate`; nothing persists across reloads
 * yet — the completion screen says so plainly.
 */
export function ReviewPage({ words, onRate, onExit }: ReviewPageProps) {
  const [queueIds] = useState(() => words.filter((word) => word.dueForReview).map((w) => w.id));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState<ReviewResult[]>([]);

  const canPronounce = isSpeechSynthesisSupported();
  const total = queueIds.length;
  const currentWord = total > 0 ? words.find((word) => word.id === queueIds[index]) : undefined;

  function handleRate(rating: ReviewRating) {
    if (!currentWord) return;
    const updated = applyReviewRating(currentWord, rating);
    onRate(currentWord.id, rating);
    setResults((previous) => [
      ...previous,
      {
        wordId: currentWord.id,
        term: currentWord.term,
        rating,
        masteryBefore: currentWord.mastery,
        masteryAfter: updated.mastery,
      },
    ]);
    setRevealed(false);
    setIndex((previous) => previous + 1);
  }

  const header = (
    <PageHeader
      title="Review session"
      subtitle={
        total === 0
          ? 'No words were due when this session started.'
          : `Word ${Math.min(index + 1, total)} of ${total} · ${total - index} remaining`
      }
      actions={
        <Button variant="ghost" icon={ArrowLeft} onClick={onExit}>
          Exit review
        </Button>
      }
    />
  );

  if (total === 0) {
    return (
      <div className="space-y-6">
        {header}
        <section className="rounded-2xl border border-border-subtle bg-surface p-8 text-center shadow-card">
          <p className="font-semibold text-ink-primary">Nothing due right now</p>
          <p className="mt-1 text-sm text-ink-secondary">
            Words appear here once spaced repetition marks them due.
          </p>
          <Button variant="primary" className="mt-5" onClick={onExit}>
            Back to Dashboard
          </Button>
        </section>
      </div>
    );
  }

  if (index >= total || !currentWord) {
    const counts = ratingOrder.map((rating) => ({
      rating,
      count: results.filter((result) => result.rating === rating).length,
    }));
    return (
      <div className="space-y-6">
        {header}
        <section
          aria-label="Session complete"
          className="mx-auto max-w-2xl rounded-2xl border border-border-subtle bg-surface p-8 shadow-card"
        >
          <div className="text-center">
            <span className="inline-flex rounded-full bg-lexora-success-soft p-3 text-lexora-success">
              <BadgeCheck size={28} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-ink-primary">
              Session complete
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              You reviewed {results.length} {results.length === 1 ? 'word' : 'words'}.
            </p>
            <p className="mt-4 flex flex-wrap justify-center gap-2">
              {counts.map(({ rating, count }) => (
                <span
                  key={rating}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${ratingMeta[rating].classes}`}
                >
                  {ratingMeta[rating].label}
                  <span className="font-mono tabular-nums">{count}</span>
                </span>
              ))}
            </p>
          </div>

          <ul className="mt-6 divide-y divide-border-subtle">
            {results.map((result) => (
              <li key={result.wordId} className="flex items-center justify-between gap-3 py-2.5">
                <span className="font-bold text-ink-primary">{result.term}</span>
                <span className="font-mono text-sm text-ink-secondary tabular-nums">
                  {result.masteryBefore}% → {result.masteryAfter}%
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-5 text-center text-xs text-ink-muted">
            Mastery changes apply for this visit only — reloading resets the sample data.
            Saving progress arrives with accounts in a later phase.
          </p>

          <div className="mt-6 text-center">
            <Button variant="primary" onClick={onExit}>
              Back to Dashboard
            </Button>
          </div>
        </section>
      </div>
    );
  }

  const collectionName = getCollectionById(currentWord.collectionId)?.name ?? '';
  const progress = Math.round((index / total) * 100);

  return (
    <div className="space-y-6">
      {header}

      <div className="mx-auto w-full max-w-2xl">
        <ProgressBar value={progress} label="Review progress" />
        <p aria-live="polite" className="mt-2 text-center font-mono text-xs text-ink-secondary tabular-nums">
          {index} of {total} reviewed
        </p>
      </div>

      <section
        aria-label={`Review card for ${currentWord.term}`}
        className="mx-auto max-w-2xl rounded-2xl border border-border-subtle bg-surface p-6 shadow-card sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-lexora-soft px-2.5 py-1 text-xs font-bold text-lexora">
            {collectionName}
          </span>
          <StatusPill status={getMasteryStatus(currentWord)} />
        </div>

        <div className="mt-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-4xl font-extrabold tracking-tight text-ink-primary">
              {currentWord.term}
            </h2>
            <p className="mt-1.5 font-mono text-base text-ink-secondary">{currentWord.phonetic}</p>
            <p className="mt-1 text-sm font-semibold text-ink-muted capitalize">
              {currentWord.partOfSpeech}
            </p>
          </div>
          <button
            type="button"
            onClick={() => speakTerm(currentWord.term)}
            disabled={!canPronounce}
            title={canPronounce ? `Pronounce ${currentWord.term}` : 'Speech synthesis is not supported in this browser'}
            aria-label={`Pronounce ${currentWord.term}`}
            className="rounded-full border border-border-subtle p-2.5 text-lexora transition-colors hover:bg-lexora-soft focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Volume2 size={19} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 border-t border-border-subtle pt-6">
          {!revealed ? (
            <div className="text-center">
              <p className="text-sm text-ink-secondary">
                Say the meaning to yourself, then reveal it to check.
              </p>
              <Button variant="primary" icon={Eye} className="mt-4" onClick={() => setRevealed(true)}>
                Reveal meaning
              </Button>
            </div>
          ) : (
            <>
              <p className="text-base font-medium sm:text-lg">{currentWord.definition}</p>
              <blockquote className="mt-4 rounded-xl bg-lexora-bg p-4 text-sm text-ink-secondary">
                {highlightTerm(currentWord.exampleSentence, currentWord.term)}
              </blockquote>

              <div className="mt-5">
                <p className="mb-1.5 text-xs font-bold tracking-wide text-ink-muted uppercase">
                  Current mastery
                </p>
                <ProgressBar
                  value={currentWord.mastery}
                  label={`Mastery of ${currentWord.term}`}
                  showValue
                />
              </div>

              <p className="mt-6 text-center text-sm font-semibold text-ink-secondary">
                How well did you know it?
              </p>
              <div className="mt-3 grid grid-cols-3 gap-3">
                {ratingOrder.map((rating) => {
                  const meta = ratingMeta[rating];
                  const Icon = meta.icon;
                  const delta = reviewRatingDeltas[rating];
                  return (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => handleRate(rating)}
                      aria-label={`Rate ${currentWord.term} as ${meta.label} (${delta > 0 ? '+' : ''}${delta}% mastery)`}
                      className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-3 text-sm font-bold transition focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${meta.classes}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Icon size={17} strokeWidth={2.5} aria-hidden="true" />
                        {meta.label}
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums opacity-80">
                        {delta > 0 ? `+${delta}` : delta}% mastery
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

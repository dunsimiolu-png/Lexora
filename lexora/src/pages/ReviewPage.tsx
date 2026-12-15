import { useMemo } from 'react';
import { X } from 'lucide-react';
import { Flashcard } from '../components/review/Flashcard';
import { RatingBar } from '../components/review/RatingBar';
import { SessionSummary } from '../components/review/SessionSummary';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { useReviewSession, type ReviewHandler } from '../hooks/useReviewSession';
import { getCollectionById } from '../data/mockVocabulary';
import { previewRatings } from '../lib/reviewScheduler';
import type { VocabularyWord } from '../types/vocabulary';

interface ReviewPageProps {
  words: VocabularyWord[];
  onReview: ReviewHandler;
  onExit: () => void;
}

/**
 * Flashcard review session (Phase 6). This page is a thin shell:
 * `useReviewSession` owns queue/attempt state, the scheduler owns all
 * scheduling math, and Flashcard/RatingBar/SessionSummary own the UI.
 * Progress counts unique completed cards against the session's targeted
 * set (due + new cards snapshotted at start).
 */
export function ReviewPage({ words, onReview, onExit }: ReviewPageProps) {
  const session = useReviewSession(words, onReview);
  const { currentWord, revealed, stats } = session;

  // Previews computed from the same scheduler transition `onReview`
  // applies, so the interval on each button always matches the result.
  const previews = useMemo(
    () => (revealed && currentWord ? previewRatings(currentWord.schedule, new Date()) : null),
    [currentWord, revealed],
  );

  const exitButton = (
    <Button variant="secondary" onClick={onExit}>
      <X aria-hidden="true" className="h-4 w-4" />
      Exit review
    </Button>
  );

  if (stats.targetedCount === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Review session" subtitle="Spaced-repetition flashcards" actions={exitButton} />
        <section className="rounded-2xl border border-border-subtle bg-surface p-8 text-center shadow-card">
          <h2 className="text-lg font-bold text-ink-primary">Nothing to review right now</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
            No cards are due and there are no new words waiting. Come back when
            something is scheduled.
          </p>
          <div className="mt-6">
            <Button onClick={onExit}>Back to Dashboard</Button>
          </div>
        </section>
      </div>
    );
  }

  if (session.isComplete) {
    return (
      <div className="space-y-6">
        <PageHeader title="Review session" subtitle="Spaced-repetition flashcards" actions={exitButton} />
        <SessionSummary
          stats={stats}
          attempts={session.attempts}
          heldCards={session.heldCards}
          onExit={onExit}
        />
      </div>
    );
  }

  if (!currentWord) return null;

  const attemptsForWord = session.attempts.filter(
    (attempt) => attempt.wordId === currentWord.id,
  ).length;
  const progressValue = (stats.completedCount / stats.targetedCount) * 100;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader
        title="Review session"
        subtitle="Recall each word's meaning, reveal the answer, then rate yourself honestly."
        actions={exitButton}
      />

      <div>
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-ink-secondary">
            Card {Math.min(stats.completedCount + 1, stats.targetedCount)} of{' '}
            {stats.targetedCount}
          </span>
          <span className="text-ink-secondary">
            {stats.completedCount} completed · {stats.attemptCount} attempts
          </span>
        </div>
        <ProgressBar
          value={progressValue}
          label={`Session progress: ${stats.completedCount} of ${stats.targetedCount} cards completed`}
        />
      </div>

      <Flashcard
        key={`${currentWord.id}-${attemptsForWord}`}
        word={currentWord}
        collectionName={getCollectionById(currentWord.collectionId)?.name}
        revealed={revealed}
        onShowAnswer={session.showAnswer}
      />

      {revealed && previews ? (
        <RatingBar previews={previews} onRate={session.rate} />
      ) : (
        <p className="text-center text-xs text-ink-secondary">
          Tip: be honest — Again now is worth more than a false Good.
        </p>
      )}

      <p className="hidden text-center text-xs text-ink-secondary sm:block">
        {revealed ? 'Press 1–4 to rate this card.' : 'Press Space to show the answer.'}
      </p>
    </div>
  );
}

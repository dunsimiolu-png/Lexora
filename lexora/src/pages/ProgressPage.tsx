import { useState } from 'react';
import { Flame, RotateCcw } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { streakFromLog } from '../lib/persistence';
import type { ReviewLogEntry, ReviewRating } from '../types/review';
import type { VocabularyStats } from '../types/vocabulary';

/**
 * Learning Progress: derived analytics over the word schedules and the
 * persisted review log — status mix, average memory-strength, current
 * streak, last-7-days activity, rating breakdown and overall recall.
 * Nothing here is stored separately; everything derives from state
 * that already exists.
 */

interface ProgressPageProps {
  stats: VocabularyStats;
  reviewLog: ReviewLogEntry[];
  onResetDemo: () => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const RATING_ORDER: ReviewRating[] = ['again', 'hard', 'good', 'easy'];
const RATING_LABEL: Record<ReviewRating, string> = {
  again: 'Again',
  hard: 'Hard',
  good: 'Good',
  easy: 'Easy',
};

function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function ProgressPage({ stats, reviewLog, onResetDemo }: ProgressPageProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const now = new Date();
  const streak = streakFromLog(reviewLog, now);

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const dayStart = now.getTime() - (6 - index) * DAY_MS;
    const key = dayKey(dayStart);
    const count = reviewLog.filter((entry) => entry.reviewedAt.slice(0, 10) === key).length;
    const label = new Date(dayStart).toLocaleDateString('en-GB', { weekday: 'short' });
    return { key, label, count };
  });
  const maxDayCount = Math.max(1, ...lastSevenDays.map((day) => day.count));

  const ratingCounts = RATING_ORDER.map((rating) => ({
    rating,
    count: reviewLog.filter((entry) => entry.rating === rating).length,
  }));
  const totalReviews = reviewLog.length;
  const recalled = ratingCounts
    .filter((item) => item.rating !== 'again')
    .reduce((sum, item) => sum + item.count, 0);
  const recallRate = totalReviews === 0 ? null : Math.round((recalled / totalReviews) * 100);

  const statCards = [
    { label: 'Total words', value: String(stats.totalWords) },
    { label: 'Mastered', value: String(stats.masteredCount) },
    { label: 'Learning', value: String(stats.learningCount) },
    { label: 'New', value: String(stats.newCount) },
    { label: 'Reviews logged', value: String(totalReviews) },
    { label: 'Overall recall', value: recallRate === null ? '—' : `${recallRate}%` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Progress"
        subtitle="Your mastery, streak and recall — derived live from your review schedules and history."
      />

      <section aria-label="Key figures" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-card"
          >
            <p className="text-3xl font-extrabold text-ink-primary">{card.value}</p>
            <p className="mt-1 text-sm font-bold text-ink-secondary">{card.label}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          aria-label="Memory strength"
          className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
        >
          <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
            Average memory strength
          </h2>
          <ProgressBar
            value={stats.averageMastery}
            showValue
            label="Average memory strength estimate"
            className="mt-3"
          />
          <p className="mt-2 text-sm text-ink-secondary">
            Estimated from review schedules — mastered words ({stats.masteredCount} of{' '}
            {stats.totalWords}) are those at 80% or above.
          </p>
          <p className="mt-4 flex items-center gap-2 text-sm font-bold text-ink-primary">
            <Flame aria-hidden="true" className="size-5 text-lexora-yellow" />
            {streak} day streak
          </p>
        </section>

        <section
          aria-label="Review activity"
          className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
        >
          <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
            Reviews — last 7 days
          </h2>
          {totalReviews === 0 ? (
            <p className="mt-3 text-sm text-ink-secondary">
              No reviews logged yet. Finish a review session and your activity will appear here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {lastSevenDays.map((day) => (
                <li key={day.key} className="flex items-center gap-3 text-sm">
                  <span className="w-10 shrink-0 font-bold text-ink-secondary">{day.label}</span>
                  <span
                    aria-hidden="true"
                    className="h-3 rounded-full bg-lexora transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${Math.round((day.count / maxDayCount) * 100)}%` }}
                  />
                  <span className="shrink-0 font-bold text-ink-primary">
                    {day.count} {day.count === 1 ? 'review' : 'reviews'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section
        aria-label="Rating breakdown"
        className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
      >
        <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
          How you rated cards
        </h2>
        {totalReviews === 0 ? (
          <p className="mt-3 text-sm text-ink-secondary">
            Ratings from your review sessions will be tallied here.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2 sm:grid-cols-4">
            {ratingCounts.map(({ rating, count }) => (
              <li
                key={rating}
                className="rounded-xl border border-border-subtle bg-lexora-bg px-4 py-3 text-center"
              >
                <p className="text-2xl font-extrabold text-ink-primary">{count}</p>
                <p className="text-sm font-bold text-ink-secondary">{RATING_LABEL[rating]}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-label="Demo data"
        className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
      >
        <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
          Demo data
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Everything is stored locally in this browser. Resetting restores the original sample
          words and clears your review history.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {confirmingReset ? (
            <>
              <span className="text-sm font-bold text-lexora-error" role="alert">
                Reset everything to the sample data?
              </span>
              <Button
                variant="primary"
                icon={RotateCcw}
                onClick={() => {
                  onResetDemo();
                  setConfirmingReset(false);
                }}
              >
                Reset demo data
              </Button>
              <Button variant="secondary" onClick={() => setConfirmingReset(false)}>
                Keep my data
              </Button>
            </>
          ) : (
            <Button variant="secondary" icon={RotateCcw} onClick={() => setConfirmingReset(true)}>
              Reset demo data
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

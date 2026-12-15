import { useState } from 'react';
import { Download, Flame, Play, RotateCcw } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { dayKeyLocal, streakFromLog } from '../lib/persistence';
import type { ReviewLogEntry, ReviewRating } from '../types/review';
import type { VocabularyStats, VocabularyWord } from '../types/vocabulary';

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
  words: VocabularyWord[];
  onResetAll: () => void;
  onExportBackup: () => void;
  onBeginReview: () => void;
}

const RATING_ORDER: ReviewRating[] = ['again', 'hard', 'good', 'easy'];
const RATING_LABEL: Record<ReviewRating, string> = {
  again: 'Again',
  hard: 'Hard',
  good: 'Good',
  easy: 'Easy',
};

/** Local-midnight cursor stepped back `daysBack` calendar days. */
function localDay(now: Date, daysBack: number): Date {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - daysBack);
  return date;
}

export function ProgressPage({ stats, reviewLog, words, onResetAll, onExportBackup, onBeginReview }: ProgressPageProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const now = new Date();
  const streak = streakFromLog(reviewLog, now);

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = localDay(now, 6 - index);
    const key = dayKeyLocal(date);
    const count = reviewLog.filter((entry) => {
      const time = Date.parse(entry.reviewedAt);
      return Number.isFinite(time) && dayKeyLocal(new Date(time)) === key;
    }).length;
    const label = date.toLocaleDateString('en-GB', { weekday: 'short' });
    return { key, label, count };
  });
  const maxDayCount = Math.max(1, ...lastSevenDays.map((day) => day.count));

  // Coming due: scheduled cards over the next 7 local days (incl. today).
  const comingDue = Array.from({ length: 7 }, (_, index) => {
    const date = localDay(now, -index);
    const key = dayKeyLocal(date);
    const count = words.filter((word) => {
      if (!word.schedule.dueAt) return false;
      const time = Date.parse(word.schedule.dueAt);
      return Number.isFinite(time) && time > now.getTime() && dayKeyLocal(new Date(time)) === key;
    }).length;
    return {
      key,
      label:
        index === 0
          ? 'Later today'
          : date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
      count,
    };
  });
  const hasComingDue = comingDue.some((day) => day.count > 0);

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
            <>
              <p className="mt-3 text-sm text-ink-secondary">
                No reviews logged yet. Finish a review session and your activity will appear here.
              </p>
              {stats.sessionCount > 0 ? (
                <div className="mt-4">
                  <Button variant="primary" size="sm" icon={Play} onClick={onBeginReview}>
                    Begin review ({stats.sessionCount})
                  </Button>
                </div>
              ) : null}
            </>
          ) : (
            <ul className="mt-4 space-y-2">
              {lastSevenDays.map((day) => (
                <li key={day.key} className="flex items-center gap-3 text-sm">
                  <span className="w-10 shrink-0 font-bold text-ink-secondary">{day.label}</span>
                  <span aria-hidden="true" className="h-3 min-w-0 flex-1 rounded-full bg-lexora-bg">
                    <span
                      className="block h-full rounded-full bg-lexora transition-[width] duration-500 motion-reduce:transition-none"
                      style={{ width: `${Math.round((day.count / maxDayCount) * 100)}%` }}
                    />
                  </span>
                  <span className="shrink-0 font-bold text-ink-primary">
                    {day.count} {day.count === 1 ? 'review' : 'reviews'}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {hasComingDue ? (
            <div className="mt-5 border-t border-border-subtle pt-4">
              <h3 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                Coming due
              </h3>
              <ul className="mt-2 space-y-1 text-sm">
                {comingDue
                  .filter((day) => day.count > 0)
                  .map((day) => (
                    <li key={day.key} className="flex items-center justify-between">
                      <span className="font-bold text-ink-secondary">{day.label}</span>
                      <span className="font-bold text-ink-primary tabular-nums">
                        {day.count} {day.count === 1 ? 'card' : 'cards'}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}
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
        aria-label="Your data"
        className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
      >
        <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
          Your data
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Everything is stored locally in this browser. Export a backup (JSON) to keep a copy
          elsewhere; resetting restores the original sample words and clears your review history.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="secondary" icon={Download} onClick={onExportBackup}>
            Export backup (JSON)
          </Button>
          {confirmingReset ? (
            <>
              <span className="text-sm font-bold text-error-ink" role="alert">
                Delete all your words, collections and reviews on this device? This cannot be
                undone — export a backup first if you might want it back.
              </span>
              <Button
                variant="primary"
                icon={RotateCcw}
                onClick={() => {
                  onResetAll();
                  setConfirmingReset(false);
                }}
              >
                Delete everything
              </Button>
              <Button variant="secondary" onClick={() => setConfirmingReset(false)}>
                Keep my data
              </Button>
            </>
          ) : (
            <Button variant="secondary" icon={RotateCcw} onClick={() => setConfirmingReset(true)}>
              Delete all data
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

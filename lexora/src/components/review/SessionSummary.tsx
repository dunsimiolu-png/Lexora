import { CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import type { HeldCard, SessionAttempt, SessionStats } from '../../hooks/useReviewSession';
import { formatDateTime } from '../../utils/formatDateTime';

function formatElapsed(startedAt: string, endedAt: string | null): string {
  const end = endedAt ? Date.parse(endedAt) : Date.now();
  const totalSeconds = Math.max(0, Math.round((end - Date.parse(startedAt)) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

function formatPercent(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}

const RATING_LABEL: Record<SessionAttempt['rating'], string> = {
  again: 'Again',
  hard: 'Hard',
  good: 'Good',
  easy: 'Easy',
};

interface SessionSummaryProps {
  stats: SessionStats;
  attempts: SessionAttempt[];
  heldCards: HeldCard[];
  onExit: () => void;
}

/** End-of-session summary: time, unique progress vs attempts, recall
 *  quality, what changed (new learned / lapses / matured), and any cards
 *  still held on learning steps (kept for the next session). */
export function SessionSummary({ stats, attempts, heldCards, onExit }: SessionSummaryProps) {
  const metrics: { label: string; value: string }[] = [
    { label: 'Time', value: formatElapsed(stats.startedAt, stats.endedAt) },
    { label: 'Cards completed', value: `${stats.completedCount} / ${stats.targetedCount}` },
    { label: 'Attempts', value: String(stats.attemptCount) },
    { label: 'First-attempt recall', value: formatPercent(stats.firstAttemptRecallRate) },
    { label: 'Pass rate', value: formatPercent(stats.passRate) },
    { label: 'New cards learned', value: String(stats.newLearnedCount) },
    { label: 'Lapses', value: String(stats.lapseCount) },
    { label: 'Cards matured', value: String(stats.maturedCount) },
  ];

  return (
    <section
      aria-label="Session complete"
      className="animate-card-in rounded-2xl border border-border-subtle bg-surface p-6 shadow-card motion-reduce:animate-none sm:p-8"
    >
      <div className="flex items-center gap-3">
        <CheckCircle2 aria-hidden="true" className="h-8 w-8 text-lexora-success" />
        <div>
          <h2 className="text-xl font-bold text-ink-primary">Session complete</h2>
          <p className="text-sm text-ink-secondary">
            {stats.completedCount} of {stats.targetedCount} cards completed
            {stats.attemptCount > stats.completedCount &&
              ` across ${stats.attemptCount} attempts`}
            .
          </p>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-xl bg-lexora-bg px-4 py-3">
            <dt className="text-xs text-ink-secondary">{metric.label}</dt>
            <dd className="mt-1 text-lg font-bold text-ink-primary">{metric.value}</dd>
          </div>
        ))}
      </dl>

      {heldCards.length > 0 && (
        <div className="mt-6 rounded-xl bg-lexora-yellow-soft p-4">
          <h3 className="text-sm font-semibold text-amber-ink">
            Still in learning steps ({heldCards.length})
          </h3>
          <p className="mt-1 text-sm text-amber-ink/80">
            These cards are scheduled again in about 10 minutes and will
            appear in your next session:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-amber-ink">
            {heldCards.map((card) => (
              <li key={card.wordId}>
                <span className="font-medium">{card.term}</span> — due {formatDateTime(card.dueAt)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {attempts.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-ink-primary">This session</h3>
          <ul className="mt-2 divide-y divide-border-subtle">
            {attempts.map((attempt, index) => (
              <li
                key={`${attempt.wordId}-${attempt.reviewedAt}-${index}`}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="font-medium text-ink-primary">{attempt.term}</span>
                <span className="text-ink-secondary">
                  {RATING_LABEL[attempt.rating]} · next in {attempt.nextIntervalLabel}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-6 text-xs text-ink-secondary">
        Schedules and history are saved in this browser (local storage) —
        they survive reloads on this device.
      </p>

      <div className="mt-6">
        <Button onClick={onExit}>Back to Dashboard</Button>
      </div>
    </section>
  );
}

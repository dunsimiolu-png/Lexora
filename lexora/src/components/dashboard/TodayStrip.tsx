import { Flame } from 'lucide-react';
import { ProgressBar } from '../ui/ProgressBar';
import type { VocabularyStats } from '../../types/vocabulary';

export interface TodayStripProps {
  /** Derived from the sample dataset — see getVocabularyStats. */
  stats: VocabularyStats;
  streakDays: number;
  completedDaysThisWeek: number;
  daysThisWeek: number;
}

/**
 * One slim "today at a glance" surface: what's due, what's mastered and the
 * current streak. Deliberately a single row — not a grid of stat cards.
 */
export function TodayStrip({
  stats,
  streakDays,
  completedDaysThisWeek,
  daysThisWeek,
}: TodayStripProps) {
  return (
    <section
      aria-label="Today at a glance"
      className="rounded-2xl border border-border-subtle bg-surface px-6 py-5 shadow-card"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-8">
        <div className="flex shrink-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lexora-yellow-soft text-flame">
            <Flame size={21} strokeWidth={2.25} aria-hidden="true" />
          </span>
          <div>
            <p className="font-extrabold text-ink-primary">
              {streakDays > 0 ? `${streakDays}-day streak` : 'No streak yet'}
            </p>
            <p className="text-xs text-ink-secondary">
              {streakDays === 0 && completedDaysThisWeek === 0
                ? 'Finish a review to start one'
                : `Reviews on ${completedDaysThisWeek} of the last ${daysThisWeek} days`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-start gap-6 sm:gap-8">
          <div>
            <p className="text-xl leading-tight font-extrabold text-ink-primary tabular-nums">
              {stats.dueCount}
            </p>
            <p className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
              Due
            </p>
          </div>
          <div>
            <p className="text-xl leading-tight font-extrabold text-ink-primary tabular-nums">
              {stats.masteredCount}/{stats.totalWords}
            </p>
            <p className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
              Mastered
            </p>
          </div>
          <div>
            <p className="text-xl leading-tight font-extrabold text-ink-primary tabular-nums">
              {stats.averageMastery}%
            </p>
            <p className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
              Avg. memory strength
            </p>
          </div>
        </div>

        <div className="min-w-45 flex-1">
          <p className="text-xs font-bold text-ink-secondary">Mastered words</p>
          <ProgressBar
            className="mt-1.5"
            value={stats.masteredRate * 100}
            label={`Mastered ${stats.masteredCount} of ${stats.totalWords} words`}
            tone="success"
            showValue
          />
        </div>
      </div>
    </section>
  );
}

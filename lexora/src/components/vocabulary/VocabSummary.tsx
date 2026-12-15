import { ProgressBar } from '../ui/ProgressBar';
import type { VocabularyStats } from '../../types/vocabulary';

export interface VocabSummaryProps {
  /** Derived from the sample dataset — see getVocabularyStats. */
  stats: VocabularyStats;
}

/**
 * One slim summary strip (total / new / learning / mastered + mastery
 * progress) — deliberately not a grid of four stat cards.
 */
export function VocabSummary({ stats }: VocabSummaryProps) {
  const metrics = [
    { label: 'Total words', value: stats.totalWords },
    { label: 'New', value: stats.newCount },
    { label: 'Learning', value: stats.learningCount },
    { label: 'Mastered', value: stats.masteredCount },
  ];

  return (
    <section
      aria-label="Vocabulary summary"
      className="rounded-2xl border border-border-subtle bg-surface px-6 py-5 shadow-card"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-10">
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
          {metrics.map((metric) => (
            <div key={metric.label}>
              <p className="text-xl leading-tight font-extrabold text-ink-primary tabular-nums">
                {metric.value}
              </p>
              <p className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
                {metric.label}
              </p>
            </div>
          ))}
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

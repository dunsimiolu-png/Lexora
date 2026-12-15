import { Clock, Play } from 'lucide-react';
import { Button } from '../ui/Button';
import { practiceKindLabels } from '../../data/mockVocabulary';
import type { PracticeScenario } from '../../types/vocabulary';

export interface PracticePreviewProps {
  scenarios: PracticeScenario[];
}

/**
 * Preview of the upcoming Practice Centre. The exercises themselves arrive
 * in a later phase, so every action here is a disabled "Soon" button —
 * clearly not working functionality.
 */
export function PracticePreview({ scenarios }: PracticePreviewProps) {
  return (
    <section aria-label="Practice preview">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-ink-primary">
            Practice preview
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Contextual exercises using your own words are coming to the Practice Centre.
          </p>
        </div>
        <span className="rounded-full bg-lexora-yellow-soft px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-amber-ink uppercase">
          Coming soon
        </span>
      </div>

      <div className="mt-4 divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-card">
        {scenarios.map((scenario) => (
          <div
            key={scenario.id}
            className="flex flex-col gap-4 p-5 transition-colors hover:bg-lexora-bg/70 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold tracking-wider text-lexora uppercase">
                  {practiceKindLabels[scenario.kind]}
                </span>
                <span aria-hidden="true" className="text-ink-muted">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-muted tabular-nums">
                  <Clock size={12} strokeWidth={2.5} aria-hidden="true" />
                  {scenario.estimatedMinutes} min
                </span>
              </p>
              <h3 className="mt-1.5 font-bold text-ink-primary">{scenario.title}</h3>
              <p className="mt-0.5 text-sm text-ink-secondary">{scenario.description}</p>
            </div>

            <Button variant="secondary" size="sm" icon={Play} soon className="shrink-0">
              Start
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}

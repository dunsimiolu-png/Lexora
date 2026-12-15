import { ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import { practiceKindLabels } from '../../data/mockVocabulary';
import type { PracticeScenario } from '../../types/vocabulary';
import { Button } from '../ui/Button';

interface PracticePreviewProps {
  scenarios: PracticeScenario[];
  /** Start the exercise this scenario describes, scoped to its words. */
  onStart: (scenario: PracticeScenario) => void;
  onOpenPractice: () => void;
  hasWords: boolean;
  wordCount: number;
  generating: boolean;
  error: string | null;
  stale: boolean;
  onGenerate: () => void;
  onAddWord: () => void;
}

/**
 * Dashboard practice scenarios — each is a live, working entry point
 * into the Practice Centre using the relevant exercise type and (when
 * the scenario names a collection) only that collection's words.
 */
export function PracticePreview({
  scenarios,
  onStart,
  onOpenPractice,
  hasWords,
  wordCount,
  generating,
  error,
  stale,
  onGenerate,
  onAddWord,
}: PracticePreviewProps) {
  return (
    <section aria-labelledby="practice-scenarios-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="practice-scenarios-heading" className="text-lg font-extrabold text-ink-primary">
            Practice scenarios
          </h2>
          <p className="mt-0.5 text-sm text-ink-secondary">
            Contextual exercises from your own words — pick one to start.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {scenarios.length > 0 && (
            <Button variant="secondary" size="sm" icon={RefreshCw} disabled={generating} onClick={onGenerate}>
              {generating ? 'Generating…' : 'Regenerate'}
            </Button>
          )}
          <button
            type="button"
            onClick={onOpenPractice}
            className="inline-flex items-center gap-1 text-sm font-bold text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
          >
            Open Practice Centre <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
      {error && scenarios.length > 0 && (
        <p role="alert" className="text-sm font-bold text-error-ink">
          {error}
        </p>
      )}

      {scenarios.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card">
          <h3 className="font-extrabold text-ink-primary">
            {!hasWords
              ? 'No scenarios yet'
              : stale
                ? 'Your words changed'
                : 'Scenarios are made from your words'}
          </h3>
          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-ink-secondary">
            {!hasWords
              ? 'Add your first word and Lexora AI will build practice scenarios around the words you actually want to learn.'
              : stale
                ? 'Your library changed since these scenarios were generated. Regenerate to get scenarios for your current words.'
                : `Generate practice scenarios from your ${wordCount} ${wordCount === 1 ? 'word' : 'words'} — each one targets a real context for using them.`}
          </p>
          {error && (
            <p role="alert" className="mt-3 text-sm font-bold text-error-ink">
              {error}
            </p>
          )}
          <div className="mt-4">
            {hasWords ? (
              <Button variant="primary" icon={Sparkles} disabled={generating} onClick={onGenerate}>
                {generating ? 'Generating…' : stale ? 'Regenerate scenarios' : 'Generate scenarios'}
              </Button>
            ) : (
              <Button variant="primary" onClick={onAddWord}>
                Add your first word
              </Button>
            )}
          </div>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-3">
        {scenarios.map((scenario) => (
          <article
            key={scenario.id}
            className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-extrabold text-ink-primary">{scenario.title}</h3>
              <span className="shrink-0 rounded-full bg-lexora-soft px-2.5 py-1 text-xs font-extrabold tracking-wider text-lexora uppercase">
                {practiceKindLabels[scenario.kind]}
              </span>
            </div>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-secondary">{scenario.description}</p>
            <div className="mt-4">
              <Button variant="secondary" size="sm" onClick={() => onStart(scenario)}>
                Start practise
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

import type { LucideIcon } from 'lucide-react';
import { LayoutGrid } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';

export interface PlaceholderPageProps {
  title: string;
  description: string;
  icon: LucideIcon;
  /** Real navigation back to a built page — placeholders are never dead ends. */
  onGoToDashboard: () => void;
}

/**
 * Generic Coming Soon screen for areas not built yet (Collections,
 * Practice Centre, Learning Progress). Clearly labelled so a placeholder
 * is never mistaken for a working feature.
 */
export function PlaceholderPage({
  title,
  description,
  icon: Icon,
  onGoToDashboard,
}: PlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={description} />

      <section
        aria-label={`${title} coming soon`}
        className="rounded-2xl border border-border-subtle bg-surface px-6 py-14 text-center shadow-card sm:px-10"
      >
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-lexora-soft text-lexora">
          <Icon size={26} strokeWidth={2.25} aria-hidden="true" />
        </span>
        <p className="mt-5 inline-flex rounded-full bg-lexora-yellow-soft px-3 py-1 text-[11px] font-extrabold tracking-wide text-amber-ink uppercase">
          Coming soon
        </p>
        <h2 className="mt-3 text-xl font-extrabold tracking-tight text-ink-primary">
          {title} isn't part of this build yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
          This area is planned but not built yet. Dashboard and My Vocabulary are
          available now — head there to keep learning.
        </p>
        <div className="mt-6 flex justify-center">
          <Button variant="secondary" icon={LayoutGrid} onClick={onGoToDashboard}>
            Back to Dashboard
          </Button>
        </div>
      </section>
    </div>
  );
}

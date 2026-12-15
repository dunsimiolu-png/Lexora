import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  /** Current page, 1-based. */
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** First item number on this page (0 when there are no items). */
  rangeStart: number;
  /** Last item number on this page (0 when there are no items). */
  rangeEnd: number;
  totalItems: number;
}

type PageItem = number | 'ellipsis';

/** Compact page list: all pages when few, otherwise 1 … window … last. */
function getPageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const windowPages = [1, page - 1, page, page + 1, totalPages].filter(
    (candidate, index, all) =>
      candidate >= 1 && candidate <= totalPages && all.indexOf(candidate) === index,
  );
  const items: PageItem[] = [];
  windowPages.forEach((candidate, index) => {
    if (index > 0 && candidate - windowPages[index - 1] > 1) items.push('ellipsis');
    items.push(candidate);
  });
  return items;
}

const navButtonClasses =
  'inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface px-3 py-2.5 text-xs font-bold text-ink-primary transition-colors hover:border-lexora/40 hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border-subtle disabled:hover:text-ink-primary';

/** Footer pagination for the vocabulary table. Buttons disable at the ends. */
export function Pagination({
  page,
  totalPages,
  onPageChange,
  rangeStart,
  rangeEnd,
  totalItems,
}: PaginationProps) {
  const pageItems = getPageItems(page, totalPages);

  return (
    <div className="flex flex-col justify-between gap-3 border-t border-border-subtle bg-lexora-bg/60 px-5 py-4 sm:flex-row sm:items-center">
      <p className="text-xs text-ink-secondary tabular-nums">
        Showing{' '}
        <strong className="font-bold text-ink-primary">
          {rangeStart}–{rangeEnd}
        </strong>{' '}
        of <strong className="font-bold text-ink-primary">{totalItems}</strong> words
      </p>

      <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          className={navButtonClasses}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={14} strokeWidth={2.5} aria-hidden="true" />
          Previous
        </button>

        {pageItems.map((item, index) =>
          item === 'ellipsis' ? (
            <span key={`ellipsis-${index}`} aria-hidden="true" className="px-1 text-xs text-ink-muted">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-current={item === page ? 'page' : undefined}
              aria-label={`Page ${item}`}
              onClick={() => onPageChange(item)}
              className={`grid h-10 min-w-10 place-items-center rounded-lg px-2 font-mono text-xs tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${
                item === page
                  ? 'bg-lexora-fill font-bold text-white'
                  : 'border border-border-subtle bg-surface font-semibold text-ink-secondary hover:border-lexora/40 hover:text-lexora'
              }`}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          className={navButtonClasses}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
        </button>

      </nav>
    </div>
  );
}

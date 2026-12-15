import { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import type { Collection, MasteryStatus } from '../../types/vocabulary';

/** Sort orders offered in the toolbar. */
export type VocabSortKey = 'date-desc' | 'alpha-asc' | 'mastery-desc';

/** Status filter: a mastery status, or 'all'. */
export type StatusFilter = MasteryStatus | 'all';

export interface VocabToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  collectionId: string;
  onCollectionChange: (value: string) => void;
  collections: Collection[];
  sort: VocabSortKey;
  onSortChange: (value: VocabSortKey) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  /** Counts after search + collection filtering, before the status filter. */
  statusCounts: Record<StatusFilter, number>;
  /** Words left after all filters, for the “Showing X of Y” label. */
  visibleCount: number;
  totalCount: number;
}

const statusTabs: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'learning', label: 'Learning' },
  { key: 'mastered', label: 'Mastered' },
];

const selectClasses =
  'rounded-xl border border-border-subtle bg-surface py-2 pr-8 pl-3 text-xs font-bold text-ink-primary transition focus:border-lexora focus:ring-2 focus:ring-lexora/30 focus:outline-none';

/**
 * Search, collection/sort selects and status tabs for the vocabulary
 * workspace. ⌘K / Ctrl+K focuses the search box (advertised in the UI,
 * so it is wired up here rather than decorative).
 */
export function VocabToolbar({
  query,
  onQueryChange,
  collectionId,
  onCollectionChange,
  collections,
  sort,
  onSortChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  visibleCount,
  totalCount,
}: VocabToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="relative w-full max-w-md flex-1">
          <label htmlFor="vocab-search" className="sr-only">
            Search words, definitions or pronunciation
          </label>
          <Search
            size={16}
            strokeWidth={2.25}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
          />
          <input
            ref={searchRef}
            id="vocab-search"
            type="text"
            inputMode="search"
            autoComplete="off"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search words, definitions or pronunciation…"
            className="w-full rounded-xl border border-border-subtle bg-lexora-bg py-2.5 pr-16 pl-10 text-sm text-ink-primary transition placeholder:text-ink-muted focus:border-lexora focus:bg-surface focus:ring-2 focus:ring-lexora/30 focus:outline-none"
          />
          <kbd
            aria-hidden="true"
            className="absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-muted sm:inline-block"
          >
            Ctrl K
          </kbd>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="flex items-center gap-2">
            <label htmlFor="collection-filter" className="text-xs font-bold text-ink-muted">
              Collection
            </label>
            <select
              id="collection-filter"
              value={collectionId}
              onChange={(event) => onCollectionChange(event.target.value)}
              className={selectClasses}
            >
              <option value="all">All Collections</option>
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-control" className="text-xs font-bold text-ink-muted">
              Sort
            </label>
            <select
              id="sort-control"
              value={sort}
              onChange={(event) => onSortChange(event.target.value as VocabSortKey)}
              className={selectClasses}
            >
              <option value="date-desc">Date Added (Newest)</option>
              <option value="alpha-asc">Alphabetical (A–Z)</option>
              <option value="mastery-desc">Mastery (High to Low)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter by mastery status"
          className="inline-flex flex-wrap gap-1 rounded-xl border border-border-subtle bg-lexora-bg p-1"
        >
          {statusTabs.map((tab) => {
            const isActive = tab.key === statusFilter;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => onStatusFilterChange(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${
                  isActive
                    ? 'bg-lexora text-white shadow-sm'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {tab.label}
                <span className="ml-1.5 font-mono tabular-nums opacity-80">
                  {statusCounts[tab.key]}
                </span>
              </button>
            );
          })}
        </div>

        <p aria-live="polite" className="font-mono text-xs text-ink-secondary tabular-nums">
          Showing {visibleCount} of {totalCount} entries
        </p>
      </div>
    </div>
  );
}

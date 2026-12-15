import { useMemo, useState } from 'react';
import { Flag, Plus, Upload } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/vocabulary/Pagination';
import { VocabSummary } from '../components/vocabulary/VocabSummary';
import { VocabTable } from '../components/vocabulary/VocabTable';
import { VocabToolbar } from '../components/vocabulary/VocabToolbar';
import type { StatusFilter, VocabSortKey } from '../components/vocabulary/VocabToolbar';
import { getCardStatus, getMasteryPercent, isDue } from '../lib/reviewScheduler';
import type { Collection, VocabularyStats, VocabularyWord } from '../types/vocabulary';

export interface VocabularyPageProps {
  words: VocabularyWord[];
  collections: Collection[];
  /** Derived from the same dataset in App — see getVocabularyStats. */
  stats: VocabularyStats;
  /** Open the Add Word dialog, optionally preselecting a collection. */
  onAddWord: (collectionId?: string) => void;
  /** Open the word form in edit mode for this word. */
  onEditWord: (wordId: string) => void;
  /** Toggle a word's flagged (starred) state. */
  onToggleFlagged: (wordId: string) => void;
  /** Open the Import Words dialog. */
  onImport: () => void;
  /** Open the word detail page for a word. */
  onOpenWord: (wordId: string) => void;
  /** Start a scoped review over flagged words only. */
  onReviewFlagged: () => void;
  /** Collection preselected when arriving from the Collections page. */
  initialCollectionId?: string;
}

const PAGE_SIZE = 8;

/**
 * My Vocabulary workspace: summary strip plus a toolbar-driven word
 * table. All filtering/sorting/pagination happens client-side with
 * derived counts. Add Word opens the add dialog; Import opens the
 * paste-import dialog.
 */
export function VocabularyPage({
  words,
  collections,
  stats,
  onAddWord,
  onOpenWord,
  onEditWord,
  onToggleFlagged,
  onReviewFlagged,
  onImport,
  initialCollectionId,
}: VocabularyPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [collectionId, setCollectionId] = useState(initialCollectionId ?? 'all');
  const [sort, setSort] = useState<VocabSortKey>('date-desc');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Every filter change returns to the first page with nothing expanded.
  function resetPaging() {
    setPage(1);
    setExpandedId(null);
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    resetPaging();
  }

  function handleStatusFilterChange(value: StatusFilter) {
    setStatusFilter(value);
    resetPaging();
  }

  function handleCollectionChange(value: string) {
    setCollectionId(value);
    resetPaging();
  }

  function handleSortChange(value: VocabSortKey) {
    setSort(value);
    resetPaging();
  }

  function handleFlaggedOnlyChange(value: boolean) {
    setFlaggedOnly(value);
    resetPaging();
  }

  function clearFilters() {
    setQuery('');
    setStatusFilter('all');
    setCollectionId('all');
    setSort('date-desc');
    setFlaggedOnly(false);
    resetPaging();
  }

  function toggleExpand(id: string) {
    setExpandedId((current) => (current === id ? null : id));
  }

  /** Search + collection + flagged first — status counts derive from this. */
  const searchedWords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return words.filter((word) => {
      const matchesCollection = collectionId === 'all' || word.collectionId === collectionId;
      const matchesFlagged = !flaggedOnly || word.flagged === true;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        word.term.toLowerCase().includes(normalizedQuery) ||
        word.definition.toLowerCase().includes(normalizedQuery) ||
        (word.phonetic ?? '').toLowerCase().includes(normalizedQuery) ||
        word.synonyms.some((synonym) => synonym.toLowerCase().includes(normalizedQuery)) ||
        word.collocations.some((collocation) => collocation.toLowerCase().includes(normalizedQuery)) ||
        word.exampleSentence.toLowerCase().includes(normalizedQuery);
      return matchesCollection && matchesFlagged && matchesQuery;
    });
  }, [words, query, collectionId, flaggedOnly]);

  const statusCounts = useMemo<Record<StatusFilter, number>>(() => {
    const now = new Date();
    const counts: Record<StatusFilter, number> = {
      all: searchedWords.length,
      due: 0,
      new: 0,
      learning: 0,
      mastered: 0,
    };
    for (const word of searchedWords) {
      counts[getCardStatus(word.schedule)] += 1;
      if (isDue(word.schedule, now)) counts.due += 1;
    }
    return counts;
  }, [searchedWords]);

  const sortedWords = useMemo(() => {
    const now = new Date();
    const filtered =
      statusFilter === 'all'
        ? searchedWords
        : statusFilter === 'due'
          ? searchedWords.filter((word) => isDue(word.schedule, now))
          : searchedWords.filter((word) => getCardStatus(word.schedule) === statusFilter);

    return [...filtered].sort((a, b) => {
      switch (sort) {
        case 'alpha-asc':
          return a.term.localeCompare(b.term);
        case 'mastery-desc':
          return (
            getMasteryPercent(b.schedule) - getMasteryPercent(a.schedule) ||
            a.term.localeCompare(b.term)
          );
        case 'date-desc':
          return b.addedAt.localeCompare(a.addedAt) || a.term.localeCompare(b.term);
        case 'due-asc': {
          const aDue = a.schedule.dueAt ? Date.parse(a.schedule.dueAt) : Number.POSITIVE_INFINITY;
          const bDue = b.schedule.dueAt ? Date.parse(b.schedule.dueAt) : Number.POSITIVE_INFINITY;
          return aDue - bDue || a.term.localeCompare(b.term);
        }
      }
    });
  }, [searchedWords, statusFilter, sort]);

  const totalPages = Math.max(1, Math.ceil(sortedWords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedWords = sortedWords.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const rangeStart = sortedWords.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, sortedWords.length);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="My Vocabulary"
        subtitle={`Build, organise and master your personal lexicon — ${stats.totalWords} saved words.`}
        actions={
          <>
            {words.some((word) => word.flagged) ? (
              <Button variant="secondary" icon={Flag} onClick={onReviewFlagged}>
                Review flagged ({words.filter((word) => word.flagged).length})
              </Button>
            ) : null}
            <Button variant="secondary" icon={Upload} onClick={onImport}>
              Import Words
            </Button>
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => onAddWord(collectionId !== 'all' ? collectionId : undefined)}
            >
              Add Word
            </Button>
          </>
        }
      />

      <VocabSummary stats={stats} />

      <section
        aria-label="Vocabulary workspace"
        className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-card"
      >
        <h2 className="sr-only">Vocabulary workspace</h2>
        <div className="border-b border-border-subtle p-5">
          <VocabToolbar
            query={query}
            onQueryChange={handleQueryChange}
            collectionId={collectionId}
            onCollectionChange={handleCollectionChange}
            collections={collections}
            sort={sort}
            onSortChange={handleSortChange}
            statusFilter={statusFilter}
            onStatusFilterChange={handleStatusFilterChange}
            statusCounts={statusCounts}
            visibleCount={sortedWords.length}
            totalCount={words.length}
            flaggedOnly={flaggedOnly}
            onFlaggedOnlyChange={handleFlaggedOnlyChange}
          />
        </div>

        <VocabTable
          words={pagedWords}
          collections={collections}
          expandedId={expandedId}
          onToggleExpand={toggleExpand}
          onClearFilters={clearFilters}
          onOpenWord={onOpenWord}
          onEditWord={onEditWord}
          onToggleFlagged={onToggleFlagged}
          libraryEmpty={words.length === 0}
          onAddWord={() => onAddWord(collectionId !== 'all' ? collectionId : undefined)}
        />

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onPageChange={setPage}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          totalItems={sortedWords.length}
        />
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Plus, Upload } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/vocabulary/Pagination';
import { VocabSummary } from '../components/vocabulary/VocabSummary';
import { VocabTable } from '../components/vocabulary/VocabTable';
import { VocabToolbar } from '../components/vocabulary/VocabToolbar';
import type { StatusFilter, VocabSortKey } from '../components/vocabulary/VocabToolbar';
import { getCardStatus, getMasteryPercent } from '../lib/reviewScheduler';
import type { Collection, VocabularyStats, VocabularyWord } from '../types/vocabulary';

export interface VocabularyPageProps {
  words: VocabularyWord[];
  collections: Collection[];
  /** Derived from the same dataset in App — see getVocabularyStats. */
  stats: VocabularyStats;
  /** Open the Add Word dialog. */
  onAddWord: () => void;
  /** Open the word detail page for a word. */
  onOpenWord: (wordId: string) => void;
  /** Collection preselected when arriving from the Collections page. */
  initialCollectionId?: string;
}

const PAGE_SIZE = 8;

/**
 * My Vocabulary workspace: summary strip plus a toolbar-driven word
 * table. All filtering/sorting/pagination happens client-side with
 * derived counts. Add Word opens the add dialog; Import remains a
 * disabled "Soon" placeholder until its flow is built.
 */
export function VocabularyPage({
  words,
  collections,
  stats,
  onAddWord,
  onOpenWord,
  initialCollectionId,
}: VocabularyPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [collectionId, setCollectionId] = useState(initialCollectionId ?? 'all');
  const [sort, setSort] = useState<VocabSortKey>('date-desc');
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

  function clearFilters() {
    setQuery('');
    setStatusFilter('all');
    setCollectionId('all');
    setSort('date-desc');
    resetPaging();
  }

  function toggleExpand(id: string) {
    setExpandedId((current) => (current === id ? null : id));
  }

  /** Search + collection first — status tab counts are derived from this. */
  const searchedWords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return words.filter((word) => {
      const matchesCollection = collectionId === 'all' || word.collectionId === collectionId;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        word.term.toLowerCase().includes(normalizedQuery) ||
        word.definition.toLowerCase().includes(normalizedQuery) ||
        word.phonetic.toLowerCase().includes(normalizedQuery);
      return matchesCollection && matchesQuery;
    });
  }, [words, query, collectionId]);

  const statusCounts = useMemo<Record<StatusFilter, number>>(() => {
    const counts: Record<StatusFilter, number> = {
      all: searchedWords.length,
      new: 0,
      learning: 0,
      mastered: 0,
    };
    for (const word of searchedWords) {
      counts[getCardStatus(word.schedule)] += 1;
    }
    return counts;
  }, [searchedWords]);

  const sortedWords = useMemo(() => {
    const filtered =
      statusFilter === 'all'
        ? searchedWords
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
            <Button variant="secondary" icon={Upload} soon>
              Import Words
            </Button>
            <Button variant="primary" icon={Plus} onClick={onAddWord}>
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
          />
        </div>

        <VocabTable
          words={pagedWords}
          collections={collections}
          expandedId={expandedId}
          onToggleExpand={toggleExpand}
          onClearFilters={clearFilters}
          onOpenWord={onOpenWord}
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

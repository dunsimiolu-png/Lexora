import { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { AddWordModal, type NewWordDraft } from './components/vocabulary/AddWordModal';
import { ImportWordsModal } from './components/vocabulary/ImportWordsModal';
import type { ImportRow } from './lib/importWords';
import type { PageKey } from './components/layout/Sidebar';
import { defaultCollection, getFeaturedWord, getVocabularyStats } from './data/mockVocabulary';
import { AiError, fetchScenarios } from './lib/ai';
import {
  clearScenarioCache,
  loadScenarioCache,
  saveScenarioCache,
  scenariosFingerprint as computeScenariosFingerprint,
} from './lib/scenarios';
import {
  activeDayCount,
  clearState,
  dayKeyLocal,
  loadState,
  saveState,
  serializeState,
  STORAGE_KEY,
  streakFromLog,
} from './lib/persistence';
import { useTheme } from './hooks/useTheme';
import { applyRating, createReviewSchedule } from './lib/reviewScheduler';
import type { ReviewLogEntry, ReviewOutcome, ReviewRating, ReviewSchedule } from './types/review';
import type { Collection, PracticeScenario, VocabularyWord } from './types/vocabulary';
import { CollectionsPage } from './pages/CollectionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { PracticePage, type PracticeMode } from './pages/PracticePage';
import { ProgressPage } from './pages/ProgressPage';
import { ReviewPage } from './pages/ReviewPage';
import { VocabularyPage } from './pages/VocabularyPage';
import { WordDetailPage } from './pages/WordDetailPage';

/**
 * Root component: owns which page is showing, the word list (with each
 * word's review schedule), collections and the review log. State is
 * persisted locally (see lib/persistence) so it survives reloads on
 * this device; the shapes mirror the future Supabase tables
 * (schedule → per-user review_state, log → review_log). Every count is
 * derived from those shapes via the pure scheduler. No router yet.
 */
export default function App() {
  const [theme, setTheme] = useTheme();
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [initialState] = useState(() => loadState());
  // Fresh start: no sample seeding. A new user begins with an empty
  // library and the single default collection (persistence v2).
  const [words, setWords] = useState<VocabularyWord[]>(initialState?.words ?? []);
  const [collections, setCollections] = useState<Collection[]>(
    initialState?.collections ?? [defaultCollection],
  );
  const [reviewLog, setReviewLog] = useState<ReviewLogEntry[]>(initialState?.reviewLog ?? []);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [pageBeforeWord, setPageBeforeWord] = useState<PageKey>('vocabulary');
  const [saveFailed, setSaveFailed] = useState(false);
  const [externalChange, setExternalChange] = useState(false);
  const [initialScenarioCache] = useState(() => loadScenarioCache());
  const [scenarios, setScenarios] = useState<PracticeScenario[]>(
    initialScenarioCache?.scenarios ?? [],
  );
  const [storedScenarioFingerprint, setStoredScenarioFingerprint] = useState<string | null>(
    initialScenarioCache?.fingerprint ?? null,
  );
  const [scenariosGenerating, setScenariosGenerating] = useState(false);
  const [scenariosError, setScenariosError] = useState<string | null>(null);
  const [vocabPreset, setVocabPreset] = useState<string | null>(null);
  const [wordModal, setWordModal] = useState<
    | { mode: 'create'; defaultCollectionId?: string }
    | { mode: 'edit'; wordId: string }
    | null
  >(null);
  const [showImport, setShowImport] = useState(false);
  /** Optional scoped review session (one word / one collection / flagged). */
  const [reviewScope, setReviewScope] = useState<{ words: VocabularyWord[]; label: string } | null>(
    null,
  );
  /** Optional scoped practice session (a scenario or one collection). */
  const [practiceScope, setPracticeScope] = useState<{
    words: VocabularyWord[];
    mode: PracticeMode;
    label?: string;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    const saved = saveState({ version: 2, words, collections, reviewLog });
    // Report the outcome from a callback rather than synchronously in
    // the effect body (react-hooks/set-state-in-effect).
    const frame = requestAnimationFrame(() => setSaveFailed(!saved));
    return () => cancelAnimationFrame(frame);
  }, [words, collections, reviewLog]);

  // Multi-tab guard: another tab saving newer state means this tab's
  // next save would silently overwrite it (last-writer-wins). Warn and
  // let the user reload instead of clobbering.
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY && event.newValue !== null) {
        setExternalChange(true);
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const currentScenarioFingerprint = computeScenariosFingerprint(words, collections);
  const visibleScenarios =
    storedScenarioFingerprint === currentScenarioFingerprint ? scenarios : [];
  const scenariosStale =
    storedScenarioFingerprint !== null && storedScenarioFingerprint !== currentScenarioFingerprint;

  async function handleGenerateScenarios() {
    if (words.length === 0 || scenariosGenerating) return;
    setScenariosGenerating(true);
    setScenariosError(null);
    try {
      const generated = await fetchScenarios(words, collections);
      const fingerprint = computeScenariosFingerprint(words, collections);
      setScenarios(generated);
      setStoredScenarioFingerprint(fingerprint);
      saveScenarioCache({ scenarios: generated, fingerprint });
    } catch (error) {
      setScenariosError(
        error instanceof AiError ? error.message : 'AI generation is unavailable right now.',
      );
    } finally {
      setScenariosGenerating(false);
    }
  }

  // Sample `now` once per render so every derived figure in this render
  // (due counts, session size, badges) agrees about the same instant.
  const renderNow = new Date();
  const stats = getVocabularyStats(words, renderNow);
  const featuredWord = getFeaturedWord(words, renderNow);
  const featuredCollectionName =
    collections.find((collection) => collection.id === featuredWord?.collectionId)?.name ?? '';
  // Streak/activity always derive from the real review log (0 for a fresh
  // library) — the same figures Learning Progress shows.
  const streakDays = streakFromLog(reviewLog, renderNow);
  const completedDaysThisWeek = activeDayCount(reviewLog, renderNow);

  const goToDashboard = () => setActivePage('dashboard');

  /**
   * Start a review session, optionally scoped to a word subset (a single
   * word, one collection, or all flagged words). The session still only
   * queues due + new cards within the scope; the scheduler is untouched.
   */
  function startReview(scopeWords?: VocabularyWord[], label?: string) {
    setReviewScope(scopeWords ? { words: scopeWords, label: label ?? '' } : null);
    setActivePage('review');
  }

  function startCollectionReview(collectionId: string) {
    const collection = collections.find((candidate) => candidate.id === collectionId);
    startReview(
      words.filter((word) => word.collectionId === collectionId),
      collection ? `Collection · ${collection.name}` : undefined,
    );
  }

  function startFlaggedReview() {
    startReview(
      words.filter((word) => word.flagged),
      'Flagged words',
    );
  }

  function startPractice(scopeWords: VocabularyWord[], mode: PracticeMode, label?: string) {
    setPracticeScope((previous) => ({
      words: scopeWords,
      mode,
      label,
      nonce: (previous?.nonce ?? 0) + 1,
    }));
    setActivePage('practice');
  }

  function startScenario(scenario: PracticeScenario) {
    const modeByKind: Record<PracticeScenario['kind'], PracticeMode> = {
      'scenario-quiz': 'choice',
      'fill-in-the-blank': 'blank',
      'word-arrangement': 'build',
      'sentence-building': 'build',
    };
    const scopedWords = scenario.collectionId
      ? words.filter((word) => word.collectionId === scenario.collectionId)
      : words;
    startPractice(scopedWords, modeByKind[scenario.kind], scenario.title);
  }

  /**
   * Apply one flashcard self-rating through the pure scheduler and
   * store the new schedule on the word. Returns the outcome so the
   * session hook can record the attempt (interval label, mastery
   * before/after) for its summary.
   */
  function handleReviewWord(wordId: string, rating: ReviewRating, now: Date): ReviewOutcome | undefined {
    const word = words.find((candidate) => candidate.id === wordId);
    if (!word) return undefined;

    const outcome = applyRating(wordId, word.schedule, rating, now);

    setWords((previous) =>
      previous.map((candidate) =>
        candidate.id === wordId ? { ...candidate, schedule: outcome.schedule } : candidate,
      ),
    );
    setReviewLog((previous) => [
      ...previous,
      { id: `${outcome.log.wordId}-${outcome.log.reviewedAt}-${previous.length}`, ...outcome.log },
    ]);
    return outcome;
  }

  /**
   * Undo the last rating: restore the word's pre-rating schedule and
   * remove the most recent log entry for that word, so streaks and
   * stats re-derive without the undone attempt.
   */
  function handleUndoReview(wordId: string, scheduleBefore: ReviewSchedule) {
    setWords((previous) =>
      previous.map((candidate) =>
        candidate.id === wordId ? { ...candidate, schedule: scheduleBefore } : candidate,
      ),
    );
    setReviewLog((previous) => {
      const matchIndex = previous.findLastIndex((entry) => entry.wordId === wordId);
      return matchIndex === -1 ? previous : previous.filter((_, index) => index !== matchIndex);
    });
  }

  /** Delete everything on this device and start afresh (empty library). */
  function resetAllData() {
    clearState();
    clearScenarioCache();
    setWords([]);
    setCollections([defaultCollection]);
    setReviewLog([]);
    setScenarios([]);
    setStoredScenarioFingerprint(null);
    setScenariosError(null);
    setSelectedWordId(null);
  }

  function uniqueId(base: string, existing: string[]): string {
    const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    if (!existing.includes(slug)) return slug;
    return `${slug}-${Date.now().toString(36)}`;
  }

  function handleAddWord(draft: NewWordDraft, options: { addAnother: boolean }) {
    const id = uniqueId(draft.term, words.map((word) => word.id));
    const newWord: VocabularyWord = {
      id,
      ...draft,
      schedule: createReviewSchedule(),
      addedAt: dayKeyLocal(new Date()),
    };
    setWords((previous) => [newWord, ...previous]);
    if (!options.addAnother) {
      setWordModal(null);
      setSelectedWordId(id);
      setActivePage('word');
    }
  }

  /** Edit preserves id, schedule, addedAt, flag and confusingWith. */
  function handleEditWord(wordId: string, draft: NewWordDraft) {
    setWords((previous) =>
      previous.map((word) => (word.id === wordId ? { ...word, ...draft } : word)),
    );
    setWordModal(null);
  }

  function handleImportWords(rows: ImportRow[], collectionId: string) {
    const usedIds = new Set(words.map((word) => word.id));
    const addedAt = dayKeyLocal(new Date());
    const newWords: VocabularyWord[] = rows.map((row) => {
      const id = uniqueId(row.term, [...usedIds]);
      usedIds.add(id);
      return {
        id,
        term: row.term,
        phonetic: '',
        partOfSpeech: 'noun',
        definition: row.definition,
        exampleSentence: row.exampleSentence,
        synonyms: [],
        collocations: [],
        collectionId,
        schedule: createReviewSchedule(),
        addedAt,
      };
    });
    setWords((previous) => [...newWords, ...previous]);
    setShowImport(false);
  }

  function handleToggleFlagged(wordId: string) {
    setWords((previous) =>
      previous.map((word) =>
        word.id === wordId ? { ...word, flagged: !word.flagged } : word,
      ),
    );
  }

  function handleDeleteWord(wordId: string) {
    setWords((previous) => previous.filter((word) => word.id !== wordId));
    // History for a deleted word goes with it — Progress must not count
    // reviews of words that no longer exist.
    setReviewLog((previous) => previous.filter((entry) => entry.wordId !== wordId));
    if (selectedWordId === wordId) setSelectedWordId(null);
    setActivePage('vocabulary');
  }

  function handleExportBackup() {
    const blob = new Blob([serializeState({ version: 2, words, collections, reviewLog })], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lexora-backup-${dayKeyLocal(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function shortNameFor(name: string): string {
    return name.length <= 20
      ? name
      : name
          .split(/\s+/)
          .map((part) => part[0]?.toUpperCase() ?? '')
          .join('');
  }

  function handleCreateCollection(name: string, description: string) {
    const id = uniqueId(name, collections.map((collection) => collection.id));
    const collection: Collection = { id, name, shortName: shortNameFor(name), description };
    setCollections((previous) => [...previous, collection]);
  }

  /** Rename/re-describe a collection; its id (and every word's link) is unchanged. */
  function handleUpdateCollection(collectionId: string, name: string, description: string) {
    setCollections((previous) =>
      previous.map((collection) =>
        collection.id === collectionId
          ? { ...collection, name, description, shortName: shortNameFor(name) }
          : collection,
      ),
    );
  }

  function handleDeleteCollection(collectionId: string) {
    const fallback = collections.find((collection) => collection.id !== collectionId);
    if (!fallback) return; // never delete the last collection
    setWords((previous) =>
      previous.map((word) =>
        word.collectionId === collectionId ? { ...word, collectionId: fallback.id } : word,
      ),
    );
    setCollections((previous) => previous.filter((collection) => collection.id !== collectionId));
  }

  function handleOpenWord(wordId: string) {
    setPageBeforeWord((previous) => (activePage === 'word' ? previous : activePage));
    setSelectedWordId(wordId);
    setActivePage('word');
  }

  /** Sidebar navigation: arriving at My Vocabulary without a preset
   *  shows the whole library (a Collections preset never leaks in). */
  function handleNavigate(page: PageKey) {
    if (page === 'vocabulary') setVocabPreset(null);
    setActivePage(page);
  }

  function handleViewCollection(collectionId: string) {
    setVocabPreset(collectionId);
    setActivePage('vocabulary');
  }

  const selectedWord = words.find((word) => word.id === selectedWordId) ?? null;
  const effectivePreset =
    vocabPreset && collections.some((collection) => collection.id === vocabPreset)
      ? vocabPreset
      : undefined;

  function renderVocabulary() {
    return (
      <VocabularyPage
        key={effectivePreset ?? 'all'}
        words={words}
        collections={collections}
        stats={stats}
        initialCollectionId={effectivePreset}
        onAddWord={(collectionId) => setWordModal({ mode: 'create', defaultCollectionId: collectionId })}
        onOpenWord={handleOpenWord}
        onEditWord={(wordId) => setWordModal({ mode: 'edit', wordId })}
        onToggleFlagged={handleToggleFlagged}
        onReviewFlagged={startFlaggedReview}
        onImport={() => setShowImport(true)}
      />
    );
  }

  function renderPage() {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            stats={stats}
            featuredWord={featuredWord}
            featuredCollectionName={featuredCollectionName}
            scenarios={visibleScenarios}
            streakDays={streakDays}
            completedDaysThisWeek={completedDaysThisWeek}
            daysThisWeek={7}
            onBeginReview={() => startReview()}
            onAddWord={() => setWordModal({ mode: 'create' })}
            onOpenWord={handleOpenWord}
            onOpenPractice={() => startPractice(words, 'choice')}
            onStartScenario={startScenario}
            onGenerateScenarios={() => void handleGenerateScenarios()}
            scenariosGenerating={scenariosGenerating}
            scenariosError={scenariosError}
            scenariosStale={scenariosStale}
          />
        );
      case 'vocabulary':
        return renderVocabulary();
      case 'word':
        return selectedWord ? (
          <WordDetailPage
            word={selectedWord}
            collectionName={
              collections.find((collection) => collection.id === selectedWord.collectionId)?.name
            }
            onBack={() => setActivePage(pageBeforeWord === 'word' ? 'vocabulary' : pageBeforeWord)}
            onReview={() => startReview([selectedWord], `“${selectedWord.term}”`)}
            onEdit={() => setWordModal({ mode: 'edit', wordId: selectedWord.id })}
            onToggleFlagged={() => handleToggleFlagged(selectedWord.id)}
            onDelete={() => handleDeleteWord(selectedWord.id)}
          />
        ) : (
          renderVocabulary()
        );
      case 'review':
        return (
          <ReviewPage
            words={reviewScope?.words ?? words}
            collections={collections}
            scopeLabel={reviewScope?.label || undefined}
            onReview={handleReviewWord}
            onUndoReview={handleUndoReview}
            onExit={goToDashboard}
          />
        );
      case 'collections':
        return (
          <CollectionsPage
            collections={collections}
            words={words}
            onCreateCollection={handleCreateCollection}
            onUpdateCollection={handleUpdateCollection}
            onDeleteCollection={handleDeleteCollection}
            onViewWords={handleViewCollection}
            onOpenWord={handleOpenWord}
            onReviewCollection={startCollectionReview}
            onPracticeCollection={(collection) =>
              startPractice(
                words.filter((word) => word.collectionId === collection.id),
                'choice',
                collection.name,
              )
            }
          />
        );
      case 'practice':
        return (
          <PracticePage
            key={practiceScope?.nonce ?? 0}
            words={practiceScope?.words ?? words}
            initialMode={practiceScope?.mode ?? 'choice'}
            scopeLabel={practiceScope?.label}
            onExit={goToDashboard}
            onAddWord={() => setWordModal({ mode: 'create' })}
            onOpenWord={handleOpenWord}
          />
        );
      case 'progress':
        return (
          <ProgressPage
            stats={stats}
            reviewLog={reviewLog}
            words={words}
            onResetAll={resetAllData}
            onExportBackup={handleExportBackup}
            onBeginReview={() => startReview()}
          />
        );
    }
  }

  return (
    <AppShell
      activePage={activePage}
      onNavigate={handleNavigate}
      stats={stats}
      collectionCount={collections.length}
      streakDays={streakDays}
      theme={theme}
      onThemeChange={setTheme}
    >
      {saveFailed && (
        <p
          role="alert"
          className="mb-6 flex items-start gap-2 rounded-xl border border-lexora-error/40 bg-lexora-error-soft px-4 py-3 text-sm font-bold text-error-ink"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Changes can’t be saved in this browser right now (storage is full or blocked).
          They will be lost when you close this tab — export a backup from Learning Progress.
        </p>
      )}
      {externalChange && (
        <p
          role="alert"
          className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-lexora-error/40 bg-lexora-error-soft px-4 py-3 text-sm font-bold text-error-ink"
        >
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          Lexora was changed in another tab. Reload to see the latest words and reviews —
          saving here would overwrite them.
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1 text-xs font-extrabold text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
          >
            <RefreshCw aria-hidden="true" className="size-3.5" /> Reload
          </button>
        </p>
      )}
      <ErrorBoundary resetKey={activePage}>
        {activePage === 'vocabulary' ? (
          renderVocabulary()
        ) : (
          <>
            {/* Keep My Vocabulary mounted (hidden) so its search/filter
                state survives a trip to a word or another page. */}
            <div hidden>{renderVocabulary()}</div>
            {renderPage()}
          </>
        )}
      </ErrorBoundary>
      {wordModal && (
        <AddWordModal
          key={wordModal.mode === 'edit' ? `edit-${wordModal.wordId}` : 'create'}
          collections={collections}
          existingTerms={words.map((word) => ({ id: word.id, term: word.term, collectionId: word.collectionId }))}
          initialWord={
            wordModal.mode === 'edit'
              ? words.find((word) => word.id === wordModal.wordId)
              : undefined
          }
          defaultCollectionId={wordModal.mode === 'create' ? wordModal.defaultCollectionId : undefined}
          onClose={() => setWordModal(null)}
          onSubmit={(draft, options) =>
            wordModal.mode === 'edit'
              ? handleEditWord(wordModal.wordId, draft)
              : handleAddWord(draft, options)
          }
        />
      )}
      {showImport && (
        <ImportWordsModal
          collections={collections}
          existingTerms={words.map((word) => word.term)}
          onClose={() => setShowImport(false)}
          onImport={handleImportWords}
        />
      )}
    </AppShell>
  );
}

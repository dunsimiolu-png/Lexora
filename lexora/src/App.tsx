import { useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { AddWordModal, type NewWordDraft } from './components/vocabulary/AddWordModal';
import type { PageKey } from './components/layout/Sidebar';
import {
  collections as seedCollections,
  getFeaturedWord,
  getStreakDays,
  getVocabularyStats,
  practiceScenarios,
  sampleWords,
  weeklyActivity,
} from './data/mockVocabulary';
import { clearState, loadState, saveState, streakFromLog } from './lib/persistence';
import { applyRating, createReviewSchedule } from './lib/reviewScheduler';
import type { ReviewLogEntry, ReviewOutcome, ReviewRating } from './types/review';
import type { Collection, VocabularyWord } from './types/vocabulary';
import { CollectionsPage } from './pages/CollectionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { PracticePage } from './pages/PracticePage';
import { ProgressPage } from './pages/ProgressPage';
import { ReviewPage } from './pages/ReviewPage';
import { VocabularyPage } from './pages/VocabularyPage';
import { WordDetailPage } from './pages/WordDetailPage';

const seedStreakDays = getStreakDays(weeklyActivity);
const completedDaysThisWeek = weeklyActivity.filter((day) => day.completed).length;

/**
 * Root component: owns which page is showing, the word list (with each
 * word's review schedule), collections and the review log. State is
 * persisted locally (see lib/persistence) so it survives reloads on
 * this device; the shapes mirror the future Supabase tables
 * (schedule → per-user review_state, log → review_log). Every count is
 * derived from those shapes via the pure scheduler. No router yet.
 */
export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [initialState] = useState(() => loadState());
  const [words, setWords] = useState(initialState?.words ?? sampleWords);
  const [collections, setCollections] = useState(initialState?.collections ?? seedCollections);
  const [reviewLog, setReviewLog] = useState<ReviewLogEntry[]>(initialState?.reviewLog ?? []);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [vocabPreset, setVocabPreset] = useState<string | null>(null);
  const [showAddWord, setShowAddWord] = useState(false);

  useEffect(() => {
    saveState({ version: 1, words, collections, reviewLog });
  }, [words, collections, reviewLog]);

  // Sample `now` once per render so every derived figure in this render
  // (due counts, session size, badges) agrees about the same instant.
  const renderNow = new Date();
  const stats = getVocabularyStats(words, renderNow);
  const featuredWord = getFeaturedWord(words);
  const featuredCollectionName =
    collections.find((collection) => collection.id === featuredWord.collectionId)?.name ?? '';
  const streakDays = reviewLog.length > 0 ? streakFromLog(reviewLog, renderNow) : seedStreakDays;

  const goToDashboard = () => setActivePage('dashboard');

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

  /** Restore the original seed dataset (clears locally persisted state). */
  function resetDemoData() {
    clearState();
    setWords(sampleWords);
    setCollections(seedCollections);
    setReviewLog([]);
  }

  function uniqueId(base: string, existing: string[]): string {
    const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    if (!existing.includes(slug)) return slug;
    return `${slug}-${Date.now().toString(36)}`;
  }

  function handleAddWord(draft: NewWordDraft) {
    const id = uniqueId(draft.term, words.map((word) => word.id));
    const newWord: VocabularyWord = {
      id,
      ...draft,
      schedule: createReviewSchedule(),
      addedAt: new Date().toISOString().slice(0, 10),
    };
    setWords((previous) => [newWord, ...previous]);
    setShowAddWord(false);
    setSelectedWordId(id);
    setActivePage('word');
  }

  function handleDeleteWord(wordId: string) {
    setWords((previous) => previous.filter((word) => word.id !== wordId));
    setActivePage('vocabulary');
  }

  function handleCreateCollection(name: string, description: string) {
    const id = uniqueId(name, collections.map((collection) => collection.id));
    const shortName =
      name.length <= 20
        ? name
        : name
            .split(/\s+/)
            .map((part) => part[0]?.toUpperCase() ?? '')
            .join('');
    const collection: Collection = { id, name, shortName, description };
    setCollections((previous) => [...previous, collection]);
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
    setSelectedWordId(wordId);
    setActivePage('word');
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
        onAddWord={() => setShowAddWord(true)}
        onOpenWord={handleOpenWord}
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
            scenarios={practiceScenarios}
            streakDays={streakDays}
            completedDaysThisWeek={completedDaysThisWeek}
            daysThisWeek={weeklyActivity.length}
            onBeginReview={() => setActivePage('review')}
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
            onBack={() => setActivePage('vocabulary')}
            onReview={() => setActivePage('review')}
            onDelete={() => handleDeleteWord(selectedWord.id)}
          />
        ) : (
          renderVocabulary()
        );
      case 'review':
        return <ReviewPage words={words} onReview={handleReviewWord} onExit={goToDashboard} />;
      case 'collections':
        return (
          <CollectionsPage
            collections={collections}
            words={words}
            onCreateCollection={handleCreateCollection}
            onDeleteCollection={handleDeleteCollection}
            onViewWords={handleViewCollection}
            onOpenWord={handleOpenWord}
          />
        );
      case 'practice':
        return <PracticePage words={words} onExit={goToDashboard} />;
      case 'progress':
        return <ProgressPage stats={stats} reviewLog={reviewLog} onResetDemo={resetDemoData} />;
    }
  }

  return (
    <AppShell
      activePage={activePage}
      onNavigate={setActivePage}
      stats={stats}
      collectionCount={collections.length}
      streakDays={streakDays}
    >
      <ErrorBoundary>{renderPage()}</ErrorBoundary>
      {showAddWord && (
        <AddWordModal
          collections={collections}
          onClose={() => setShowAddWord(false)}
          onSubmit={handleAddWord}
        />
      )}
    </AppShell>
  );
}

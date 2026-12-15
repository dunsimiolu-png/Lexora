import { useState } from 'react';
import { ChartColumn, FolderOpen, GraduationCap } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import type { PageKey } from './components/layout/Sidebar';
import {
  collections,
  getCollectionById,
  getFeaturedWord,
  getStreakDays,
  getVocabularyStats,
  practiceScenarios,
  sampleWords,
  weeklyActivity,
} from './data/mockVocabulary';
import { applyRating } from './lib/reviewScheduler';
import type { ReviewOutcome, ReviewRating } from './types/review';
import { DashboardPage } from './pages/DashboardPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { ReviewPage } from './pages/ReviewPage';
import { VocabularyPage } from './pages/VocabularyPage';

const streakDays = getStreakDays(weeklyActivity);
const completedDaysThisWeek = weeklyActivity.filter((day) => day.completed).length;

/**
 * Root component: owns which page is showing and the word list (with
 * each word's review schedule). Every count is derived from those
 * shapes via the pure scheduler. No router yet — and, per the approved
 * Phase 6 scope, nothing persists across reloads yet; that arrives with
 * the backend phase, where schedule → per-user review_state and the
 * scheduler's log drafts → review_log.
 */
export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [words, setWords] = useState(sampleWords);

  // Sample `now` once per render so every derived figure in this render
  // (due counts, session size, badges) agrees about the same instant.
  const renderNow = new Date();
  const stats = getVocabularyStats(words, renderNow);
  const featuredWord = getFeaturedWord(words);
  const featuredCollectionName = getCollectionById(featuredWord.collectionId)?.name ?? '';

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
    // The outcome's log draft is the history record; collecting history
    // centrally arrives with the persistence phase that will consume it.
    return outcome;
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
        return <VocabularyPage words={words} collections={collections} stats={stats} />;
      case 'review':
        return <ReviewPage words={words} onReview={handleReviewWord} onExit={goToDashboard} />;
      case 'collections':
        return (
          <PlaceholderPage
            title="Collections"
            description="Organise your words into themed collections and study them together."
            icon={FolderOpen}
            onGoToDashboard={goToDashboard}
          />
        );
      case 'practice':
        return (
          <PlaceholderPage
            title="Practice Centre"
            description="Contextual quizzes and sentence-building exercises using your own words."
            icon={GraduationCap}
            onGoToDashboard={goToDashboard}
          />
        );
      case 'progress':
        return (
          <PlaceholderPage
            title="Learning Progress"
            description="See your mastery, review streak and recall over time."
            icon={ChartColumn}
            onGoToDashboard={goToDashboard}
          />
        );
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
      {renderPage()}
    </AppShell>
  );
}

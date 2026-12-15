import { useState } from 'react';
import { ChartColumn, FolderOpen, GraduationCap } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import type { PageKey } from './components/layout/Sidebar';
import {
  applyReviewRating,
  collections,
  getCollectionById,
  getFeaturedWord,
  getStreakDays,
  getVocabularyStats,
  practiceScenarios,
  sampleWords,
  weeklyActivity,
} from './data/mockVocabulary';
import type { ReviewRating } from './types/vocabulary';
import { DashboardPage } from './pages/DashboardPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { ReviewPage } from './pages/ReviewPage';
import { VocabularyPage } from './pages/VocabularyPage';

const streakDays = getStreakDays(weeklyActivity);
const completedDaysThisWeek = weeklyActivity.filter((day) => day.completed).length;

/**
 * Root component: owns which page is showing and the word list (Phase 5
 * lifted it into state so review ratings can update mastery live; every
 * count is still derived from the same shapes). No router yet —
 * deep-linkable pages arrive with authentication in a later phase.
 * Nothing persists across reloads until the backend phase.
 */
export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [words, setWords] = useState(sampleWords);

  const stats = getVocabularyStats(words);
  const featuredWord = getFeaturedWord(words);
  const featuredCollectionName = getCollectionById(featuredWord.collectionId)?.name ?? '';

  const goToDashboard = () => setActivePage('dashboard');

  /** Apply one review self-rating to a word (see applyReviewRating). */
  function handleRateWord(wordId: string, rating: ReviewRating) {
    setWords((previous) =>
      previous.map((word) => (word.id === wordId ? applyReviewRating(word, rating) : word)),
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
        return <VocabularyPage words={words} collections={collections} stats={stats} />;
      case 'review':
        return <ReviewPage words={words} onRate={handleRateWord} onExit={goToDashboard} />;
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

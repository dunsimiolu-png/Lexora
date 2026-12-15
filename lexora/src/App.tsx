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
import { DashboardPage } from './pages/DashboardPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { VocabularyPage } from './pages/VocabularyPage';

// Derived once from the sample dataset — components never hardcode counts.
const stats = getVocabularyStats(sampleWords);
const streakDays = getStreakDays(weeklyActivity);
const featuredWord = getFeaturedWord();
const featuredCollectionName = getCollectionById(featuredWord.collectionId)?.name ?? '';
const completedDaysThisWeek = weeklyActivity.filter((day) => day.completed).length;

/**
 * Root component: owns which page is showing and passes derived sample-data
 * stats down to the shell. No router yet — deep-linkable pages arrive with
 * authentication in a later phase.
 */
export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('dashboard');

  const goToDashboard = () => setActivePage('dashboard');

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
          />
        );
      case 'vocabulary':
        return <VocabularyPage words={sampleWords} collections={collections} stats={stats} />;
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

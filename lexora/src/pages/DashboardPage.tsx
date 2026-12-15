import { Bookmark, Play } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { PracticePreview } from '../components/dashboard/PracticePreview';
import { TodayStrip } from '../components/dashboard/TodayStrip';
import { WordInFocus } from '../components/dashboard/WordInFocus';
import { Button } from '../components/ui/Button';
import type {
  PracticeScenario,
  VocabularyStats,
  VocabularyWord,
} from '../types/vocabulary';

export interface DashboardPageProps {
  /** Derived from the sample dataset in App — see getVocabularyStats. */
  stats: VocabularyStats;
  featuredWord: VocabularyWord;
  featuredCollectionName: string;
  scenarios: PracticeScenario[];
  streakDays: number;
  completedDaysThisWeek: number;
  daysThisWeek: number;
}

/**
 * Dashboard: greeting with the next action, today's featured word, a slim
 * progress strip, and a clearly labelled preview of upcoming practice.
 * Review/save flows are not built yet, so their buttons are disabled
 * "Soon" placeholders (see Button's `soon` prop).
 */
export function DashboardPage({
  stats,
  featuredWord,
  featuredCollectionName,
  scenarios,
  streakDays,
  completedDaysThisWeek,
  daysThisWeek,
}: DashboardPageProps) {
  const dueLabel = stats.dueCount === 1 ? 'word' : 'words';
  const subtitle =
    stats.dueCount > 0
      ? `You have ${stats.dueCount} ${dueLabel} due for review today. Start with today's word below.`
      : "You're all caught up — no words are due for review today.";

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Welcome back"
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" icon={Bookmark} soon>
              Save Word
            </Button>
            <Button variant="primary" icon={Play} soon>
              Begin Review ({stats.dueCount})
            </Button>
          </>
        }
      />

      <WordInFocus word={featuredWord} collectionName={featuredCollectionName} />

      <TodayStrip
        stats={stats}
        streakDays={streakDays}
        completedDaysThisWeek={completedDaysThisWeek}
        daysThisWeek={daysThisWeek}
      />

      <PracticePreview scenarios={scenarios} />
    </div>
  );
}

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
  /** Opens the review session over the currently due words (Phase 5). */
  onBeginReview: () => void;
}

/**
 * Dashboard: greeting with the next action, today's featured word, a slim
 * progress strip, and a clearly labelled preview of upcoming practice.
 * Begin Review opens the Phase 5 review session; Save Word is not built
 * yet and stays a disabled "Soon" placeholder (see Button's `soon` prop).
 */
export function DashboardPage({
  stats,
  featuredWord,
  featuredCollectionName,
  scenarios,
  streakDays,
  completedDaysThisWeek,
  daysThisWeek,
  onBeginReview,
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
            {stats.dueCount > 0 ? (
              <Button variant="primary" icon={Play} onClick={onBeginReview}>
                Begin Review ({stats.dueCount})
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={Play}
                disabled
                title="No words are due for review right now"
              >
                Begin Review (0)
              </Button>
            )}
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

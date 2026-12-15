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
  /** Opens the flashcard review session (due cards, then new cards). */
  onBeginReview: () => void;
}

/**
 * Dashboard: greeting with the next action, today's featured word, a slim
 * progress strip, and a clearly labelled preview of upcoming practice.
 * Begin Review opens the Phase 6 flashcard session — its count covers
 * due cards plus new cards, while the subtitle keeps due/new separate.
 * Save Word is not built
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
  const newLabel = stats.newCount === 1 ? 'word' : 'words';
  const subtitle =
    stats.sessionCount > 0
      ? `You have ${stats.dueCount} ${dueLabel} due for review and ${stats.newCount} new ${newLabel} to learn. Start with today's word below.`
      : "You're all caught up — nothing is due and there are no new words waiting.";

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
            {stats.sessionCount > 0 ? (
              <Button variant="primary" icon={Play} onClick={onBeginReview}>
                Begin Review ({stats.sessionCount})
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={Play}
                disabled
                title="No words are due and no new words are waiting"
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

import { Play, Plus } from 'lucide-react';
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
  /** Derived in App — see getVocabularyStats. */
  stats: VocabularyStats;
  /** Today's date-seeded word; undefined only when the library is empty. */
  featuredWord: VocabularyWord | undefined;
  featuredCollectionName: string;
  scenarios: PracticeScenario[];
  streakDays: number;
  completedDaysThisWeek: number;
  daysThisWeek: number;
  /** Opens the flashcard review session (due cards, then new cards). */
  onBeginReview: () => void;
  /** Opens the Add Word dialog. */
  onAddWord: () => void;
  /** Opens a word's detail page. */
  onOpenWord: (wordId: string) => void;
  /** Opens the Practice Centre. */
  onOpenPractice: () => void;
  /** Starts the exercise a practice scenario describes. */
  onStartScenario: (scenario: PracticeScenario) => void;
  /** Generate (or regenerate) scenarios from the user's words via AI. */
  onGenerateScenarios: () => void;
  scenariosGenerating: boolean;
  scenariosError: string | null;
  /** Cached scenarios no longer match the current word library. */
  scenariosStale: boolean;
}

/**
 * Dashboard: greeting with the next action, today's featured word, a slim
 * progress strip, and practice entry points. Begin Review opens the
 * flashcard session — its count covers due cards plus new cards, while
 * the subtitle keeps due/new separate. When nothing is due, the primary
 * action becomes Practice instead of a dead disabled button.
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
  onAddWord,
  onOpenWord,
  onOpenPractice,
  onStartScenario,
  onGenerateScenarios,
  scenariosGenerating,
  scenariosError,
  scenariosStale,
}: DashboardPageProps) {
  const dueLabel = stats.dueCount === 1 ? 'word' : 'words';
  const newLabel = stats.newCount === 1 ? 'word' : 'words';
  const subtitle =
    stats.totalWords === 0
      ? 'Your library is empty — add your first word to start learning it properly.'
      : stats.sessionCount > 0
        ? `You have ${stats.dueCount} ${dueLabel} due for review and ${stats.newCount} new ${newLabel} to learn. Start with today's word below.`
        : "You're all caught up — nothing is due and there are no new words waiting.";

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Welcome back"
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" icon={Plus} onClick={onAddWord}>
              Add Word
            </Button>
            {stats.sessionCount > 0 ? (
              <Button variant="primary" icon={Play} onClick={onBeginReview}>
                Begin Review ({stats.sessionCount})
              </Button>
            ) : (
              <Button variant="primary" icon={Play} onClick={onOpenPractice}>
                Practise instead
              </Button>
            )}
          </>
        }
      />

      {featuredWord ? (
        <WordInFocus
          word={featuredWord}
          collectionName={featuredCollectionName}
          onOpenWord={() => onOpenWord(featuredWord.id)}
        />
      ) : (
        <section
          aria-label="No words yet"
          className="rounded-2xl border border-border-subtle bg-surface p-6 text-center shadow-card sm:p-8"
        >
          <p className="text-lg font-extrabold text-ink-primary">No words in your library yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
            Add a word you want to remember — its definition, an example in context, and when to
            review it next are all set up for you.
          </p>
          <div className="mt-5">
            <Button variant="primary" icon={Plus} onClick={onAddWord}>
              Add your first word
            </Button>
          </div>
        </section>
      )}

      <TodayStrip
        stats={stats}
        streakDays={streakDays}
        completedDaysThisWeek={completedDaysThisWeek}
        daysThisWeek={daysThisWeek}
      />

      <PracticePreview
        scenarios={scenarios}
        onStart={onStartScenario}
        onOpenPractice={onOpenPractice}
        hasWords={stats.totalWords > 0}
        wordCount={stats.totalWords}
        generating={scenariosGenerating}
        error={scenariosError}
        stale={scenariosStale}
        onGenerate={onGenerateScenarios}
        onAddWord={onAddWord}
      />
    </div>
  );
}

import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  ChartColumn,
  Flame,
  FolderOpen,
  GraduationCap,
  LayoutGrid,
} from 'lucide-react';
import type { VocabularyStats } from '../../types/vocabulary';

/** Pages reachable from the sidebar, plus the full-screen review session
 *  and the word detail page, which have no nav items of their own — they
 *  are entered contextually (Word Detail counts as My Vocabulary active). */
export type PageKey =
  | 'dashboard'
  | 'vocabulary'
  | 'collections'
  | 'practice'
  | 'progress'
  | 'review'
  | 'word';

interface NavItem {
  key: PageKey;
  label: string;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { key: 'vocabulary', label: 'My Vocabulary', icon: BookOpen },
  { key: 'collections', label: 'Collections', icon: FolderOpen },
  { key: 'practice', label: 'Practice Centre', icon: GraduationCap },
  { key: 'progress', label: 'Learning Progress', icon: ChartColumn },
];

export interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  /** Derived in App from the sample dataset — never hardcoded here. */
  stats: VocabularyStats;
  collectionCount: number;
  streakDays: number;
}

/** Badge shown at the right of a nav item, or null for none. Practice has
 *  no badge: its exercises are always available and unrelated to due counts. */
function badgeFor(key: PageKey, stats: VocabularyStats, collectionCount: number): string | null {
  switch (key) {
    case 'vocabulary':
      return String(stats.totalWords);
    case 'collections':
      return String(collectionCount);
    default:
      return null;
  }
}

export function Sidebar({
  activePage,
  onNavigate,
  stats,
  collectionCount,
  streakDays,
}: SidebarProps) {
  return (
    <aside className="sticky top-0 z-40 flex w-full shrink-0 flex-col border-b border-border-subtle bg-surface lg:h-screen lg:w-64 lg:border-r lg:border-b-0">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 pt-5 pb-4 lg:px-6 lg:pt-6">
        <div
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-lexora text-lg font-extrabold text-white"
        >
          L
        </div>
        <div className="min-w-0">
          <p className="text-base leading-tight font-extrabold tracking-tight text-ink-primary">
            LEXORA
          </p>
          <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Vocabulary learning
          </p>
        </div>
      </div>

      {/* Primary navigation — horizontal scroll bar on small screens */}
      <nav aria-label="Primary" className="px-3 pb-3 lg:flex-1 lg:px-3 lg:pb-0">
        <p className="hidden px-3 pt-2 pb-2 text-[11px] font-extrabold tracking-wider text-ink-muted uppercase lg:block">
          Learn
        </p>
        <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:flex-col lg:overflow-visible [&::-webkit-scrollbar]:hidden">
          {navItems.map((item) => {
            const isActive =
              item.key === activePage || (item.key === 'vocabulary' && activePage === 'word');
            const Icon = item.icon;
            const badge = badgeFor(item.key, stats, collectionCount);

            return (
              <li key={item.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none lg:gap-3 ${
                    isActive
                      ? 'bg-lexora-soft font-extrabold text-lexora'
                      : 'font-semibold text-ink-secondary hover:bg-lexora-bg hover:text-ink-primary'
                  }`}
                >
                  <Icon size={19} strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
                  <span>{item.label}</span>
                  {badge !== null ? (
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums lg:ml-auto ${
                        isActive ? 'bg-surface text-lexora' : 'bg-lexora-bg text-ink-secondary'
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Streak summary — derived from the review log, shown on desktop.
          No profile/upsell block: accounts and Premium do not exist yet. */}
      <div className="mt-auto hidden p-4 lg:block">
        <div className="flex items-center gap-3 rounded-2xl bg-lexora-yellow-soft p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-flame">
            <Flame size={20} strokeWidth={2.25} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-ink-primary">
              {streakDays > 0 ? `${streakDays}-day streak` : 'No streak yet'}
            </p>
            <p className="text-xs leading-snug text-ink-secondary">
              {streakDays > 0
                ? 'Keep showing up — small sessions add up.'
                : 'Review a word today to start one.'}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

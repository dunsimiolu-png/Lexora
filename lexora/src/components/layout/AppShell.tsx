import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import type { PageKey } from './Sidebar';
import type { VocabularyStats } from '../../types/vocabulary';

export interface AppShellProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  /** Derived in App from the sample dataset and passed down to the Sidebar. */
  stats: VocabularyStats;
  collectionCount: number;
  streakDays: number;
  children: ReactNode;
}

/**
 * Application frame: sidebar on the left on large screens, a top bar with
 * horizontally scrolling navigation below that. Page content is centred in
 * one consistent container so Dashboard and My Vocabulary feel like one
 * product.
 */
export function AppShell({
  activePage,
  onNavigate,
  stats,
  collectionCount,
  streakDays,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-lexora-bg font-sans text-ink-primary lg:flex">
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        stats={stats}
        collectionCount={collectionCount}
        streakDays={streakDays}
      />
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-5 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  );
}

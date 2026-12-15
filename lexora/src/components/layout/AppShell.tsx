import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import type { PageKey } from './Sidebar';
import type { ThemePreference } from '../../lib/theme';
import type { VocabularyStats } from '../../types/vocabulary';

export interface AppShellProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  /** Derived in App from the sample dataset and passed down to the Sidebar. */
  stats: VocabularyStats;
  collectionCount: number;
  streakDays: number;
  theme: ThemePreference;
  onThemeChange: (next: ThemePreference) => void;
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
  theme,
  onThemeChange,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-lexora-bg font-sans text-ink-primary lg:flex">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-xl bg-lexora-fill px-4 py-2 text-sm font-bold text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:outline-2 focus:outline-offset-2 focus:outline-lexora"
      >
        Skip to content
      </a>
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        stats={stats}
        collectionCount={collectionCount}
        streakDays={streakDays}
        theme={theme}
        onThemeChange={onThemeChange}
      />
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
        <div className="mx-auto w-full max-w-6xl px-5 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  );
}

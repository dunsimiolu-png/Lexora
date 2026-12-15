import { useCallback, useEffect, useState } from 'react';
import {
  applyDarkTheme,
  readThemePreference,
  resolveDarkTheme,
  systemPrefersDark,
  writeThemePreference,
  type ThemePreference,
} from '../lib/theme';

const THEME_TRANSITION_MS = 220;

/**
 * Owns the theme preference: reads the stored value once, applies the
 * effective theme on every change, persists it, and follows OS colour
 * scheme changes while the preference is 'system'. First paint is
 * handled earlier by the inline script in index.html (no flash); this
 * hook only re-applies when the preference or the OS setting changes,
 * with a short cross-fade (.theme-transition) that reduced-motion
 * overrides in CSS.
 */
export function useTheme(): [ThemePreference, (next: ThemePreference) => void] {
  const [preference, setPreference] = useState<ThemePreference>(() => readThemePreference());

  useEffect(() => {
    applyDarkTheme(resolveDarkTheme(preference, systemPrefersDark()));
  }, [preference]);

  // Follow the OS while in System mode.
  useEffect(() => {
    if (preference !== 'system' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      fadeTheme(() => applyDarkTheme(event.matches));
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [preference]);

  const choose = useCallback(
    (next: ThemePreference) => {
      if (next === preference) return;
      writeThemePreference(next);
      fadeTheme(() => applyDarkTheme(resolveDarkTheme(next, systemPrefersDark())));
      setPreference(next);
    },
    [preference],
  );

  return [preference, choose];
}

/** Run a theme application wrapped in the brief cross-fade. */
function fadeTheme(apply: () => void): void {
  const root = document.documentElement;
  root.classList.add('theme-transition');
  apply();
  window.setTimeout(() => root.classList.remove('theme-transition'), THEME_TRANSITION_MS);
}

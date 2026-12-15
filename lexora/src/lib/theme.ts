/**
 * Theme preference — pure logic, no React. The persisted preference is
 * 'light' | 'dark' | 'system'; the EFFECTIVE theme is always light or
 * dark. Keep THEME_STORAGE_KEY in sync with the inline pre-paint
 * script in index.html (which duplicates readThemePreference +
 * resolveDarkTheme because it must run before any stylesheet loads).
 */

export type ThemePreference = 'light' | 'dark' | 'system';
export type EffectiveTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'lexora:theme';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

/** Read the stored preference; anything unrecognised (or storage blocked) is 'system'. */
export function readThemePreference(
  storage: Pick<Storage, 'getItem'> | null = safeLocalStorage(),
): ThemePreference {
  try {
    const raw = storage?.getItem(THEME_STORAGE_KEY);
    return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function writeThemePreference(
  preference: ThemePreference,
  storage: Pick<Storage, 'setItem'> | null = safeLocalStorage(),
): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be unavailable (private mode, quota). The theme still
    // applies for this session; it just will not persist.
  }
}

/** Resolve a preference to the theme actually applied. */
export function resolveDarkTheme(preference: ThemePreference, systemDark: boolean): boolean {
  return preference === 'dark' || (preference === 'system' && systemDark);
}

export function systemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/** Apply an effective theme: class drives the token flip in index.css. */
export function applyDarkTheme(dark: boolean): void {
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

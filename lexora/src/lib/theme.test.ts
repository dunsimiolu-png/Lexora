import { describe, expect, it } from 'vitest';
import {
  readThemePreference,
  resolveDarkTheme,
  writeThemePreference,
  THEME_STORAGE_KEY,
} from './theme';

function fakeStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

describe('resolveDarkTheme', () => {
  it('explicit preferences always win over the OS', () => {
    expect(resolveDarkTheme('light', true)).toBe(false);
    expect(resolveDarkTheme('light', false)).toBe(false);
    expect(resolveDarkTheme('dark', true)).toBe(true);
    expect(resolveDarkTheme('dark', false)).toBe(true);
  });

  it('system follows the OS preference', () => {
    expect(resolveDarkTheme('system', true)).toBe(true);
    expect(resolveDarkTheme('system', false)).toBe(false);
  });
});

describe('theme persistence', () => {
  it('round-trips the stored preference', () => {
    const storage = fakeStorage();
    writeThemePreference('dark', storage);
    expect(storage.data[THEME_STORAGE_KEY]).toBe('dark');
    expect(readThemePreference(storage)).toBe('dark');
  });

  it('defaults to system when nothing (or garbage) is stored', () => {
    expect(readThemePreference(fakeStorage())).toBe('system');
    expect(readThemePreference(fakeStorage({ [THEME_STORAGE_KEY]: 'sepia' }))).toBe('system');
  });

  it('survives storage that throws (private mode)', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readThemePreference(throwing)).toBe('system');
    expect(() => writeThemePreference('dark', throwing)).not.toThrow();
  });
});

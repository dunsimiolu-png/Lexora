import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime } from './formatDateTime';

/**
 * Shared date formatting (hardening T3). One implementation replaces the
 * copies that lived in Flashcard, VocabTable and SessionSummary, so a
 * locale/format change happens in exactly one place. Assertions avoid a
 * full-string match on the time-of-day so the suite stays timezone-safe.
 */

describe('formatDateTime', () => {
  it('formats an ISO timestamp with day, month and time', () => {
    const result = formatDateTime('2026-01-05T13:29:00.000Z');
    expect(result).toContain('5 Jan');
    expect(result).toMatch(/\d{2}:\d{2}/);
  });

  it('renders an em dash for an unscheduled (null) timestamp', () => {
    expect(formatDateTime(null)).toBe('—');
  });
});

describe('formatDate', () => {
  it('formats a yyyy-mm-dd date without a time component', () => {
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
  });
});

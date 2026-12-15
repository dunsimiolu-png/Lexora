/**
 * Shared date formatting — the single home for the en-GB day/month/time
 * rendering used by the flashcard, vocabulary table and session summary.
 * (Previously each component carried its own copy.)
 */

function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime());
}

/** e.g. "5 Jan, 13:29"; an em dash when there is no (valid) timestamp. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (!isValidDate(date)) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** e.g. "5 Jan 2026" — for `yyyy-mm-dd` dates, interpreted as local midnight. */
export function formatDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  if (!isValidDate(date)) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

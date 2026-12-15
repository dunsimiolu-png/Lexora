import type { ReactNode } from 'react';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Wrap every occurrence of the target term in a sentence in a highlighted
 * span. Shared by Word in Focus and the expanded vocabulary rows.
 */
export function highlightTerm(sentence: string, term: string): ReactNode[] {
  if (!sentence || !term) return [sentence];
  const parts = sentence.split(new RegExp(`(${escapeRegExp(term)})`, 'gi'));
  return parts.map((part, index) =>
    part.toLowerCase() === term.toLowerCase() ? (
      <span
        key={index}
        className="font-extrabold text-lexora underline decoration-lexora/40 underline-offset-4"
      >
        {part}
      </span>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

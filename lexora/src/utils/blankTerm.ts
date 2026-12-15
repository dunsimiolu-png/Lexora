const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;

/**
 * Replace the target term (and word forms starting with it, e.g.
 * plurals/derivations) with blanks, for the pre-reveal recall prompt.
 * Case-insensitive. A blank/empty term returns the text unchanged.
 */
export function blankTerm(text: string, term: string): string {
  const target = term.trim();
  if (!text || !target) return text;
  const escaped = target.replace(REGEX_SPECIALS, '\\$&');
  const pattern = new RegExp(`(^|[^A-Za-z0-9_])${escaped}[A-Za-z0-9_]*`, 'gi');
  return text.replace(pattern, '$1______');
}

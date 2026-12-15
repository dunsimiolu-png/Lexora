/**
 * Browser pronunciation via the Web Speech API.
 *
 * Shared by WordInFocus (Dashboard) and the vocabulary table so both behave
 * identically. No audio files or network calls are involved; where
 * `speechSynthesis` is unavailable the UI disables the button instead of
 * pretending to work.
 */
export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakTerm(term: string): void {
  speakText(term);
}

/**
 * Speak arbitrary text (a term, or a whole example sentence). Fully
 * guarded: unsupported webviews simply never speak, and a throwing
 * speech engine must not escape into a click handler.
 */
export function speakText(text: string): void {
  if (!isSpeechSynthesisSupported() || typeof SpeechSynthesisUtterance !== 'function') return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB';
    utterance.rate = 0.9;
    utterance.onerror = () => {};
    window.speechSynthesis.speak(utterance);
  } catch {
    // Pronunciation is a nicety — never break the click that asked for it.
  }
}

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
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(term);
  utterance.lang = 'en-GB';
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
}

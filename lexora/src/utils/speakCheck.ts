import { normalizeAnswer } from '../lib/practice';

/**
 * Pronunciation practice via the browser SpeechRecognition API
 * (Chrome/Edge/Safari; the button explains itself where unsupported).
 * One short utterance at a time: listen once, compare the transcript
 * to the target term forgivingly (case/punctuation), report back.
 */

export class SpeechCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpeechCheckError';
  }
}

interface RecognitionAlternativeLike {
  transcript: string;
}

interface RecognitionResultLike {
  0: RecognitionAlternativeLike;
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<RecognitionResultLike> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type RecognitionConstructor = new () => RecognitionLike;

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as Record<string, unknown>;
  const ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as RecognitionConstructor) : null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionConstructor() !== null;
}

/**
 * True when the heard transcript matches the target term (forgiving on
 * case/punctuation). Recognisers often pad a lone word with filler
 * ("um, ephemeral"), so a whole-word containment match counts for
 * single words too; phrases match as a contained substring.
 */
export function matchesTerm(transcript: string, term: string): boolean {
  const heard = normalizeAnswer(transcript);
  const target = normalizeAnswer(term);
  if (!heard || !target) return false;
  if (heard === target) return true;
  if (!target.includes(' ')) return heard.split(' ').includes(target);
  return heard.includes(target);
}

/** Listen for one short utterance and resolve with its transcript. */
export function listenOnce(timeoutMs = 8_000): Promise<string> {
  const Constructor = getRecognitionConstructor();
  if (!Constructor) {
    return Promise.reject(new SpeechCheckError('Speech recognition is not available in this browser.'));
  }
  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const recognition = new Constructor();
    recognition.lang = 'en-GB';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    let graceTimer: ReturnType<typeof setTimeout> | undefined;
    const settleResolve = (transcript: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(graceTimer);
      resolve(transcript);
    };
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(graceTimer);
      reject(new SpeechCheckError(message));
    };

    // On timeout, stop() but give the engine a grace window to deliver
    // a just-finished utterance before rejecting — Chrome fires the
    // pending final result before onend, and discarding it reads as
    // "I said it and nothing happened".
    const timer = setTimeout(() => {
      if (settled) return;
      try {
        recognition.stop();
      } catch {
        // Already stopped.
      }
      graceTimer = setTimeout(() => fail('No speech heard. Try again in a quiet spot.'), 1200);
    }, timeoutMs);

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim() ?? '';
      if (transcript) settleResolve(transcript);
      else fail('No speech heard. Try again in a quiet spot.');
    };
    recognition.onerror = (event) => {
      const code = event.error ?? 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        fail('Microphone access was denied. Allow it in your browser settings to practise speaking.');
      } else if (code === 'no-speech') {
        fail('No speech heard. Try again in a quiet spot.');
      } else if (code === 'audio-capture') {
        fail('No microphone was found on this device.');
      } else if (code === 'network') {
        fail('Speech service unreachable. Chrome sends audio to its speech service — check your connection and try again.');
      } else if (code === 'aborted') {
        fail('No speech heard. Try again in a quiet spot.');
      } else {
        fail('Listening failed. Please try again.');
      }
    };
    recognition.onend = () => {
      // onresult/onerror settle first in normal flow; a bare end means
      // the engine stopped without a result.
      if (!settled) fail('No speech heard. Try again in a quiet spot.');
    };

    try {
      recognition.start();
    } catch {
      fail('Listening failed. Please try again.');
    }
  });
}

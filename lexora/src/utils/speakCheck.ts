import { normalizeAnswer } from '../lib/practice';

/**
 * Pronunciation practice via the browser SpeechRecognition API
 * (Chrome/Edge; hidden where unsupported — never a fake button).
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
 * case/punctuation). Exact for single words; for phrases the heard text
 * may contain the phrase (recognisers often prefix filler words).
 */
export function matchesTerm(transcript: string, term: string): boolean {
  const heard = normalizeAnswer(transcript);
  const target = normalizeAnswer(term);
  if (!heard || !target) return false;
  if (heard === target) return true;
  return target.includes(' ') && heard.includes(target);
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

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        recognition.stop();
      } catch {
        // Already stopped.
      }
      reject(new SpeechCheckError('No speech heard. Try again in a quiet spot.'));
    }, timeoutMs);

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new SpeechCheckError(message));
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim() ?? '';
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (transcript) resolve(transcript);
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

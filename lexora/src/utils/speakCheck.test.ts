// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isSpeechRecognitionSupported, listenOnce, matchesTerm, SpeechCheckError } from './speakCheck';

describe('matchesTerm', () => {
  it('matches case- and punctuation-insensitively', () => {
    expect(matchesTerm('Serendipity.', 'serendipity')).toBe(true);
    expect(matchesTerm('  SERENDIPITY ', 'serendipity')).toBe(true);
  });

  it('accepts a phrase inside a longer transcript; single words match as a whole word', () => {
    expect(matchesTerm('well, by the way now', 'by the way')).toBe(true);
    expect(matchesTerm('by the way', 'by the way')).toBe(true);
    // Recognisers pad lone words with filler — still a valid attempt.
    expect(matchesTerm('um, ephemeral', 'ephemeral')).toBe(true);
    expect(matchesTerm('I said ephemeral things', 'ephemeral')).toBe(true);
    // …but a substring inside another word is not the word.
    expect(matchesTerm('cephemeralx', 'ephemeral')).toBe(false);
  });

  it('rejects different words and empties', () => {
    expect(matchesTerm('serendipityy', 'serendipity')).toBe(false);
    expect(matchesTerm('', 'serendipity')).toBe(false);
    expect(matchesTerm('hello', '')).toBe(false);
  });
});

describe('listenOnce without speech recognition', () => {
  it('reports unsupported instead of hanging', async () => {
    // jsdom has no SpeechRecognition/webkitSpeechRecognition.
    expect(isSpeechRecognitionSupported()).toBe(false);
    await expect(listenOnce(50)).rejects.toBeInstanceOf(SpeechCheckError);
  });
});

type FakeResultEvent = { results: ArrayLike<{ 0: { transcript: string } }> };

class FakeRecognition {
  static lastInstance: FakeRecognition | null = null;
  static onStart: ((recognition: FakeRecognition) => void) | null = null;

  lang = '';
  interimResults = false;
  maxAlternatives = 1;
  onresult: ((event: FakeResultEvent) => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;

  constructor() {
    FakeRecognition.lastInstance = this;
  }

  start(): void {
    FakeRecognition.onStart?.(this);
  }

  stop(): void {
    // The grace-window tests emit results after stop(), mirroring
    // Chrome delivering a pending final result before onend.
  }

  emitResult(transcript: string): void {
    this.onresult?.({ results: [{ 0: { transcript } }] });
    this.onend?.();
  }

  emitError(error: string): void {
    this.onerror?.({ error });
    this.onend?.();
  }

  emitEnd(): void {
    this.onend?.();
  }
}

describe('listenOnce with a fake recogniser', () => {
  const scope = window as unknown as Record<string, unknown>;

  beforeEach(() => {
    scope.SpeechRecognition = FakeRecognition;
    FakeRecognition.onStart = null;
  });

  afterEach(() => {
    delete scope.SpeechRecognition;
    FakeRecognition.onStart = null;
  });

  it('resolves with the transcript on result', async () => {
    FakeRecognition.onStart = (recognition) => {
      setTimeout(() => recognition.emitResult('Ephemeral'), 10);
    };
    await expect(listenOnce(1000)).resolves.toBe('Ephemeral');
  });

  it('still resolves a result that lands just after the timeout stop (grace window)', async () => {
    FakeRecognition.onStart = (recognition) => {
      setTimeout(() => recognition.emitResult('late word'), 150);
    };
    await expect(listenOnce(50)).resolves.toBe('late word');
  });

  it('maps network failures to a connection message', async () => {
    FakeRecognition.onStart = (recognition) => recognition.emitError('network');
    await expect(listenOnce(1000)).rejects.toThrow(/unreachable/);
  });

  it('maps permission denial to a microphone message', async () => {
    FakeRecognition.onStart = (recognition) => recognition.emitError('not-allowed');
    await expect(listenOnce(1000)).rejects.toThrow(/denied/);
  });

  it('rejects with no-speech when the engine ends without a result', async () => {
    FakeRecognition.onStart = (recognition) => recognition.emitEnd();
    await expect(listenOnce(1000)).rejects.toThrow(/No speech heard/);
  });
});

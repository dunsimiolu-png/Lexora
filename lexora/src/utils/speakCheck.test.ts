import { describe, expect, it } from 'vitest';
import { isSpeechRecognitionSupported, listenOnce, matchesTerm, SpeechCheckError } from './speakCheck';

describe('matchesTerm', () => {
  it('matches case- and punctuation-insensitively', () => {
    expect(matchesTerm('Serendipity.', 'serendipity')).toBe(true);
    expect(matchesTerm('  SERENDIPITY ', 'serendipity')).toBe(true);
  });

  it('accepts a phrase inside a longer transcript; single words must match exactly', () => {
    expect(matchesTerm('well, by the way now', 'by the way')).toBe(true);
    expect(matchesTerm('by the way', 'by the way')).toBe(true);
    expect(matchesTerm('I said ephemeral things', 'ephemeral')).toBe(false);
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

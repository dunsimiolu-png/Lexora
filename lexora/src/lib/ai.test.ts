import { describe, expect, it } from 'vitest';
import { AiError, parseAiScenarios, parseAiWordDetails } from './ai';

describe('parseAiWordDetails', () => {
  it('sanitises a well-formed payload', () => {
    const parsed = parseAiWordDetails({
      phonetic: '  /sɪˈren.dɪp.ɪ.ti/  ',
      partOfSpeech: 'NOUN',
      definition: '  The luck of finding what you were not looking for. ',
      exampleSentence: 'By serendipity, she found the studio.',
      synonyms: [' chance ', 'fluke', 'Chance'],
      collocations: ['pure serendipity', 42, ''],
      ignored: 'field',
    });
    expect(parsed).toEqual({
      phonetic: '/sɪˈren.dɪp.ɪ.ti/',
      partOfSpeech: 'noun',
      definition: 'The luck of finding what you were not looking for.',
      exampleSentence: 'By serendipity, she found the studio.',
      synonyms: ['chance', 'fluke'],
      collocations: ['pure serendipity'],
    });
  });

  it('falls back to noun for an unknown part of speech', () => {
    const parsed = parseAiWordDetails({ definition: 'A thing.', partOfSpeech: 'interjection' });
    expect(parsed.partOfSpeech).toBe('noun');
    expect(parsed.synonyms).toEqual([]);
  });

  it('rejects payloads without a definition', () => {
    expect(() => parseAiWordDetails({ phonetic: '/x/' })).toThrow(AiError);
    expect(() => parseAiWordDetails({ definition: '   ' })).toThrow(AiError);
    expect(() => parseAiWordDetails(null)).toThrow(AiError);
    expect(() => parseAiWordDetails('word')).toThrow(AiError);
  });
});

describe('parseAiScenarios', () => {
  const collectionIds = new Set(['c1', 'c2']);

  it('keeps valid scenarios, drops unknown collections and bad kinds', () => {
    const parsed = parseAiScenarios(
      {
        scenarios: [
          { kind: 'scenario-quiz', title: 'Boardroom Briefing', description: 'Pick precise phrasing.', collectionId: 'c1' },
          { kind: 'nonsense', title: 'Bad', description: 'Dropped.' },
          { kind: 'word-arrangement', title: 'Build It', description: 'Order the sentence.', collectionId: 'nope' },
          { kind: 'fill-in-the-blank', title: '', description: 'No title, dropped.' },
        ],
      },
      collectionIds,
    );
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ kind: 'scenario-quiz', title: 'Boardroom Briefing', collectionId: 'c1' });
    expect(parsed[0].id).toBeTruthy();
    expect(parsed[1].collectionId).toBeUndefined();
    expect(parsed[1].estimatedMinutes).toBe(5);
  });

  it('rejects empty or malformed payloads', () => {
    expect(() => parseAiScenarios({ scenarios: [] }, collectionIds)).toThrow(AiError);
    expect(() => parseAiScenarios({ scenarios: 'nope' }, collectionIds)).toThrow(AiError);
    expect(() => parseAiScenarios(null, collectionIds)).toThrow(AiError);
  });
});

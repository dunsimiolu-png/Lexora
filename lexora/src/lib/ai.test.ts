import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AiError,
  fetchWordDetails,
  fetchWordDetailsMany,
  parseAiScenarios,
  parseAiWordDetails,
} from './ai';

/** Stub fetch for the word endpoint; records requested terms. `bad` fails. */
function stubWordFetch() {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { term?: string };
      const term = body.term ?? '';
      calls.push(term);
      if (term === 'bad') {
        return {
          ok: false,
          status: 502,
          headers: { get: () => 'application/json' },
          json: async () => ({ error: 'boom' }),
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ definition: `Definition of ${term}.` }),
      } as unknown as Response;
    }),
  );
  return calls;
}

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

describe('fetchWordDetails request sharing', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shares one request for concurrent same-term calls (case-insensitive)', async () => {
    const calls = stubWordFetch();
    const [a, b] = await Promise.all([
      fetchWordDetails('ephemeral'),
      fetchWordDetails(' Ephemeral '),
    ]);
    expect(calls).toEqual(['ephemeral']);
    expect(a.definition).toBe('Definition of ephemeral.');
    expect(b.definition).toBe(a.definition);
  });

  it('does not cache settled results — a later call refetches', async () => {
    const calls = stubWordFetch();
    await fetchWordDetails('ephemeral');
    await fetchWordDetails('ephemeral');
    expect(calls).toHaveLength(2);
  });
});

describe('fetchWordDetailsMany', () => {
  afterEach(() => vi.restoreAllMocks());

  it('dedupes terms and resolves each independently when one fails', async () => {
    const calls = stubWordFetch();
    const results = await fetchWordDetailsMany(['alpha', 'ALPHA', 'bad', 'beta'], { concurrency: 2 });
    expect([...calls].sort()).toEqual(['alpha', 'bad', 'beta']);
    expect(results).toHaveLength(3);
    expect(results[0]).toMatchObject({ term: 'alpha', ok: true });
    expect(results[1]).toMatchObject({ term: 'bad', ok: false, error: 'boom' });
    expect(results[2]).toMatchObject({ term: 'beta', ok: true });
    expect((results[2] as { details: { definition: string } }).details.definition).toBe(
      'Definition of beta.',
    );
  });

  it('reports progress until every item is accounted for', async () => {
    stubWordFetch();
    const onProgress = vi.fn();
    await fetchWordDetailsMany(['a', 'b', 'c'], { concurrency: 2, onProgress });
    expect(onProgress).toHaveBeenCalledTimes(3);
    expect(onProgress).toHaveBeenLastCalledWith(3, 3);
  });

  it('aborting resolves unstarted items as cancelled instead of hanging', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('AbortError')));
        }),
      ),
    );
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const results = await fetchWordDetailsMany(['a', 'b', 'c', 'd'], {
      concurrency: 2,
      signal: controller.signal,
    });
    expect(results).toHaveLength(4);
    for (const item of results) {
      expect(item.ok).toBe(false);
      if (!item.ok) expect(item.error).toBe('Generation cancelled.');
    }
  });
});

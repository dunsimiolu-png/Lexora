/**
 * POST /api/ai/scenarios { words: [{id, term, definition, collectionId}], collections: [{id, name}] }
 * Returns { scenarios: [{ kind, title, description, collectionId? }] } —
 * practice scenarios grounded in the learner's own words.
 */
import {
  callAiJson,
  checkRateLimit,
  getStringField,
  isAiHttpError,
  readJsonBody,
  sendError,
  type AiHttpError,
} from '../ai-shared.ts';

interface Req {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface Res {
  status: (code: number) => Res;
  json: (body: unknown) => void;
}

const KINDS = ['scenario-quiz', 'word-arrangement', 'fill-in-the-blank', 'sentence-building'] as const;

interface WordInput {
  id: string;
  term: string;
  definition: string;
  collectionId: string;
}

interface CollectionInput {
  id: string;
  name: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseWords(value: unknown): WordInput[] {
  if (!Array.isArray(value)) return [];
  const words: WordInput[] = [];
  for (const item of value.slice(0, 60)) {
    if (!isRecord(item)) continue;
    const id = getStringField(item, 'id', 120);
    const term = getStringField(item, 'term', 80);
    if (!id || !term) continue;
    words.push({
      id,
      term,
      definition: getStringField(item, 'definition', 300),
      collectionId: getStringField(item, 'collectionId', 120),
    });
  }
  return words;
}

function parseCollections(value: unknown): CollectionInput[] {
  if (!Array.isArray(value)) return [];
  const collections: CollectionInput[] = [];
  for (const item of value.slice(0, 20)) {
    if (!isRecord(item)) continue;
    const id = getStringField(item, 'id', 120);
    const name = getStringField(item, 'name', 80);
    if (id && name) collections.push({ id, name });
  }
  return collections;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') {
    sendError(res, { status: 405, message: 'Method not allowed.' });
    return;
  }
  const rateLimited = checkRateLimit(req);
  if (rateLimited) {
    sendError(res, rateLimited);
    return;
  }
  const body = readJsonBody(req);
  const words = body ? parseWords(body.words) : [];
  const collections = body ? parseCollections(body.collections) : [];
  if (words.length === 0) {
    sendError(res, { status: 400, message: 'Add at least one word before generating scenarios.' });
    return;
  }
  const collectionIds = new Set(collections.map((collection) => collection.id));

  try {
    const data = await callAiJson([
      {
        role: 'system',
        content:
          'You create short vocabulary practice scenarios for an English learner, based only on the words supplied. Reply with ONLY a JSON object, no other text.',
      },
      {
        role: 'user',
        content: [
          'Collections (id: name):',
          collections.map((c) => `- ${c.id}: ${c.name}`).join('\n') || '- (none)',
          '',
          'The learner\'s words (term — definition; collectionId):',
          words.map((w) => `- ${w.term} — ${w.definition} [${w.collectionId}]`).join('\n'),
          '',
          'Create 3 practice scenarios grounded in these words. Return a JSON object:',
          '{"scenarios":[{"kind":"scenario-quiz|word-arrangement|fill-in-the-blank|sentence-building","title":"short catchy title","description":"one or two sentences describing the exercise","collectionId":"id of the main collection used, or omit"}]}',
          'Use only collection ids from the list above. Vary the kinds when the words allow it.',
        ].join('\n'),
      },
    ]);

    const rawScenarios = Array.isArray(data.scenarios) ? data.scenarios : [];
    const scenarios: Record<string, string>[] = [];
    for (const item of rawScenarios) {
      if (!isRecord(item)) continue;
      const kind = getStringField(item, 'kind', 40);
      const title = getStringField(item, 'title', 90);
      const description = getStringField(item, 'description', 320);
      if (!(KINDS as readonly string[]).includes(kind) || !title || !description) continue;
      const collectionId = getStringField(item, 'collectionId', 120);
      scenarios.push({
        kind,
        title,
        description,
        ...(collectionId && collectionIds.has(collectionId) ? { collectionId } : {}),
      });
      if (scenarios.length >= 6) break;
    }
    if (scenarios.length === 0) {
      sendError(res, { status: 502, message: 'The AI could not build scenarios from your words yet. Add a few more words and retry.' });
      return;
    }
    res.status(200).json({ scenarios });
  } catch (error) {
    if (isAiHttpError(error)) {
      sendError(res, error satisfies AiHttpError);
    } else {
      sendError(res, { status: 502, message: 'AI generation failed. Please try again.' });
    }
  }
}

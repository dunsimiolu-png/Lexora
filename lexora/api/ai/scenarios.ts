/**
 * POST /api/ai/scenarios { words: [{id, term, definition, collectionId}], collections: [{id, name}] }
 * Returns { scenarios: [{ kind, title, description, collectionId? }] } —
 * practice scenarios grounded in the learner's own words.
 * The API key stays server-side in env vars (AI_API_KEY / AI_BASE_URL /
 * AI_MODEL). Helpers are inlined in this file on purpose: Vercel's ESM
 * function runtime failed to load a shared cross-file module
 * (FUNCTION_INVOCATION_FAILED) while single-file handlers work.
 * Keep the helper copies in word.ts and scenarios.ts in sync.
 */

interface Req {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface Res {
  status: (code: number) => Res;
  json: (body: unknown) => void;
}

interface AiHttpError {
  status: number;
  message: string;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const requestLog = new Map<string, number[]>();

function checkRateLimit(req: Req): AiHttpError | null {
  const forwarded = req.headers?.['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const recent = (requestLog.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    return { status: 429, message: 'Too many AI requests. Please wait a minute and try again.' };
  }
  recent.push(now);
  requestLog.set(ip, recent);
  return null;
}

function sendError(res: Res, error: AiHttpError): void {
  res.status(error.status).json({ error: error.message });
}

function readJsonBody(req: Req): Record<string, unknown> | null {
  const body = req.body;
  if (typeof body === 'string') {
    try {
      const parsed: unknown = JSON.parse(body);
      return isRecord(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return isRecord(body) ? body : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function getStringField(body: Record<string, unknown>, key: string, maxLength: number): string {
  return cleanString(body[key], maxLength);
}

interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

/**
 * Call the configured OpenAI-compatible chat endpoint and parse the
 * reply as JSON. Throws AiHttpError-shaped objects for sendError.
 * Defaults target Google Gemini's free tier; any OpenAI-compatible
 * provider works by changing AI_BASE_URL + AI_MODEL + AI_API_KEY.
 */
async function callAiJson(messages: ChatMessage[]): Promise<Record<string, unknown>> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw {
      status: 503,
      message: 'AI generation is not configured yet (missing AI_API_KEY). You can fill the form in manually.',
    } satisfies AiHttpError;
  }
  const baseUrl = (process.env.AI_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/$/, '');
  const model = process.env.AI_MODEL ?? 'gemini-3.5-flash-lite';

  // Free-tier providers intermittently answer 429/503 ("high demand")
  // or stall; each attempt is time-bounded so a hang fails fast into
  // one retry instead of eating the client's whole timeout budget.
  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7,
          response_format: { type: 'json_object' },
        }),
      });
    } catch {
      if (attempt === 1) {
        throw { status: 502, message: 'Could not reach the AI service. Please try again.' } satisfies AiHttpError;
      }
      await new Promise((resolve) => setTimeout(resolve, 700));
      continue;
    }
    if (response.ok) break;
    const retryable = response.status === 429 || response.status === 503;
    if (!retryable || attempt === 1) break;
    await new Promise((resolve) => setTimeout(resolve, 900));
  }
  if (!response || !response.ok) {
    throw { status: 502, message: 'The AI service returned an error. Please try again.' } satisfies AiHttpError;
  }

  const payload: unknown = await response.json().catch(() => null);
  const content =
    isRecord(payload) &&
    Array.isArray(payload.choices) &&
    isRecord(payload.choices[0]) &&
    isRecord(payload.choices[0].message) &&
    typeof payload.choices[0].message.content === 'string'
      ? payload.choices[0].message.content
      : null;
  if (!content) {
    throw { status: 502, message: 'The AI returned an unexpected response.' } satisfies AiHttpError;
  }
  const unfenced = content.replace(/```(?:json)?/g, '').trim();
  try {
    const parsed: unknown = JSON.parse(unfenced);
    if (!isRecord(parsed)) throw new Error('not an object');
    return parsed;
  } catch {
    throw { status: 502, message: 'The AI returned an unexpected response. Please try again.' } satisfies AiHttpError;
  }
}

function isAiHttpError(error: unknown): error is AiHttpError {
  return isRecord(error) && typeof error.status === 'number' && typeof error.message === 'string';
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
      // 140 chars is plenty for grounding scenarios and keeps the
      // prompt (and latency) down when the library is large.
      definition: getStringField(item, 'definition', 140),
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
          `The learner's words (term — definition; collectionId):`,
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

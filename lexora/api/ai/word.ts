/**
 * POST /api/ai/word { term }
 * Returns generated vocabulary entry parts as JSON:
 * { phonetic, partOfSpeech, definition, exampleSentence, synonyms, collocations }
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

function cleanStringList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    const cleaned = cleanString(item, maxLength);
    if (cleaned) result.push(cleaned);
    if (result.length >= maxItems) break;
  }
  return result;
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
  const term = body ? getStringField(body, 'term', 80) : '';
  if (!term) {
    sendError(res, { status: 400, message: 'A word or phrase is required.' });
    return;
  }

  try {
    const data = await callAiJson([
      {
        role: 'system',
        content:
          'You are a lexicographer creating vocabulary flashcards for an English learner. Reply with ONLY a JSON object, no other text.',
      },
      {
        role: 'user',
        content: [
          `Create a dictionary entry for the English word or phrase: "${term}"`,
          'Return a JSON object with exactly these fields:',
          '- "phonetic": British IPA transcription with slashes, e.g. "/sɪˈren.dɪp.ɪ.ti/"',
          '- "partOfSpeech": one of "noun", "verb", "adjective", "adverb", "phrase"',
          '- "definition": one clear learner-friendly sentence (max 40 words)',
          '- "exampleSentence": one natural sentence that uses the word',
          '- "synonyms": array of up to 5 close synonyms',
          '- "collocations": array of up to 5 natural phrases containing the word',
        ].join('\n'),
      },
    ]);

    const definition = getStringField(data, 'definition', 500);
    if (!definition) {
      sendError(res, { status: 502, message: 'The AI could not generate a definition for that word yet.' });
      return;
    }
    res.status(200).json({
      phonetic: getStringField(data, 'phonetic', 80),
      partOfSpeech: getStringField(data, 'partOfSpeech', 24).toLowerCase(),
      definition,
      exampleSentence: getStringField(data, 'exampleSentence', 400),
      synonyms: cleanStringList(data.synonyms, 6, 60),
      collocations: cleanStringList(data.collocations, 6, 80),
    });
  } catch (error) {
    if (isAiHttpError(error)) {
      sendError(res, error satisfies AiHttpError);
    } else {
      sendError(res, { status: 502, message: 'AI generation failed. Please try again.' });
    }
  }
}

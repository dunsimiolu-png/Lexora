/**
 * Shared helpers for the AI endpoints. Server-side only: the provider
 * API key comes from env vars (AI_API_KEY / AI_BASE_URL / AI_MODEL) and
 * is never sent to the browser. Defaults target Google Gemini's free
 * tier via its OpenAI-compatible endpoint; any OpenAI-compatible
 * provider (Groq, OpenRouter, …) works by changing the env vars.
 */

interface AiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface AiResponse {
  status: (code: number) => AiResponse;
  json: (body: unknown) => void;
}

export interface AiHttpError {
  status: number;
  message: string;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const requestLog = new Map<string, number[]>();

export function checkRateLimit(req: AiRequest): AiHttpError | null {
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

export function sendError(res: AiResponse, error: AiHttpError): void {
  res.status(error.status).json({ error: error.message });
}

export function readJsonBody(req: AiRequest): Record<string, unknown> | null {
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

export function cleanStringList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    const cleaned = cleanString(item, maxLength);
    if (cleaned) result.push(cleaned);
    if (result.length >= maxItems) break;
  }
  return result;
}

export function getStringField(body: Record<string, unknown>, key: string, maxLength: number): string {
  return cleanString(body[key], maxLength);
}

interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

/**
 * Call the configured OpenAI-compatible chat endpoint and parse the
 * reply as JSON. Throws AiHttpError-shaped objects for sendError.
 */
export async function callAiJson(messages: ChatMessage[]): Promise<Record<string, unknown>> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw {
      status: 503,
      message: 'AI generation is not configured yet (missing AI_API_KEY). You can fill the form in manually.',
    } satisfies AiHttpError;
  }
  const baseUrl = (process.env.AI_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/$/, '');
  const model = process.env.AI_MODEL ?? 'gemini-3.5-flash-lite';

  // Free-tier providers intermittently answer 429/503 ("high demand");
  // retry once after a short pause before giving up.
  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7,
          response_format: { type: 'json_object' },
        }),
      });
    } catch {
      throw { status: 502, message: 'Could not reach the AI service. Please try again.' } satisfies AiHttpError;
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

export function isAiHttpError(error: unknown): error is AiHttpError {
  return isRecord(error) && typeof error.status === 'number' && typeof error.message === 'string';
}

/** This module is a shared helper, not an endpoint. */
export default function sharedHelperNotEndpoint(): void {
  // No-op default export so Vercel does not treat this file as a
  // broken function route; real handlers live in api/ai/*.
}

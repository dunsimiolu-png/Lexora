/**
 * POST /api/ai/word { term }
 * Returns generated vocabulary entry parts as JSON:
 * { phonetic, partOfSpeech, definition, exampleSentence, synonyms, collocations }
 * The API key stays server-side (see ../ai-shared.ts).
 */
import {
  callAiJson,
  checkRateLimit,
  cleanStringList,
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

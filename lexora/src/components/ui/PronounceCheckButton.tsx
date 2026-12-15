import { useState } from 'react';
import { Mic } from 'lucide-react';
import { Button } from './Button';
import { isSpeechRecognitionSupported, listenOnce, matchesTerm, SpeechCheckError } from '../../utils/speakCheck';

interface PronounceCheckButtonProps {
  /** The word/phrase the learner should say. */
  term: string;
}

type CheckState =
  | { kind: 'idle' }
  | { kind: 'listening' }
  | { kind: 'matched'; heard: string }
  | { kind: 'missed'; heard: string }
  | { kind: 'error'; message: string };

/**
 * "Say it" pronunciation check: records one utterance via the browser
 * speech recogniser and compares it to the term. Stays visible in
 * browsers without speech recognition (e.g. Firefox) but explains
 * itself on click instead of silently vanishing. Feedback is advisory
 * only — it never touches review schedules.
 */
export function PronounceCheckButton({ term }: PronounceCheckButtonProps) {
  const [state, setState] = useState<CheckState>({ kind: 'idle' });

  async function handleCheck() {
    if (!isSpeechRecognitionSupported()) {
      setState({
        kind: 'error',
        message: 'Speaking practice needs Chrome or Edge — this browser has no speech recognition.',
      });
      return;
    }
    setState({ kind: 'listening' });
    try {
      const transcript = await listenOnce();
      setState(
        matchesTerm(transcript, term)
          ? { kind: 'matched', heard: transcript }
          : { kind: 'missed', heard: transcript },
      );
    } catch (error) {
      setState({
        kind: 'error',
        message: error instanceof SpeechCheckError ? error.message : 'Listening failed. Please try again.',
      });
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        icon={Mic}
        disabled={state.kind === 'listening'}
        onClick={() => void handleCheck()}
        aria-label={`Say ${term} and check your pronunciation`}
      >
        {state.kind === 'listening' ? 'Listening…' : 'Say it'}
      </Button>
      <span aria-live="polite" className="text-sm">
        {state.kind === 'listening' && (
          <span className="font-bold text-ink-secondary">Say “{term}” now…</span>
        )}
        {state.kind === 'matched' && (
          <span className="font-bold text-success-ink">
            You said “{state.heard}” — match!
          </span>
        )}
        {state.kind === 'missed' && (
          <span className="font-bold text-error-ink">
            Heard “{state.heard}” — not quite “{term}”. Try again.
          </span>
        )}
        {state.kind === 'error' && <span className="font-bold text-error-ink">{state.message}</span>}
      </span>
    </span>
  );
}

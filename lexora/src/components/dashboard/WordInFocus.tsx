import { ArrowUpRight, Sparkles, Volume2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { ProgressBar } from '../ui/ProgressBar';
import { highlightTerm } from '../../utils/highlightTerm';
import { isSpeechSynthesisSupported, speakText, speakTerm } from '../../utils/pronounce';
import { getMasteryPercent } from '../../lib/reviewScheduler';
import type { VocabularyWord } from '../../types/vocabulary';

export interface WordInFocusProps {
  word: VocabularyWord;
  /** Display name of the word's collection, resolved by the page. */
  collectionName?: string;
  /** Opens the word's detail page. */
  onOpenWord?: () => void;
}


/**
 * The featured word for today: pronunciation (real browser speech), meaning,
 * a contextual example, natural collocations and the word's
 * scheduling-derived memory strength estimate.
 */
export function WordInFocus({ word, collectionName, onOpenWord }: WordInFocusProps) {
  const speechSupported = isSpeechSynthesisSupported();
  const memoryStrength = getMasteryPercent(word.schedule);

  function pronounce() {
    speakTerm(word.term);
  }

  return (
    <section
      aria-label="Word in focus"
      className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lexora-soft px-3 py-1 text-xs font-extrabold text-lexora">
            <Sparkles size={13} strokeWidth={2.5} aria-hidden="true" />
            Word in Focus
          </span>
          {collectionName ? (
            <span className="text-sm font-bold text-ink-secondary">{collectionName}</span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {onOpenWord ? (
            <Button variant="secondary" size="sm" icon={ArrowUpRight} onClick={onOpenWord}>
              Open word
            </Button>
          ) : null}
          <button
            type="button"
            onClick={pronounce}
            disabled={!speechSupported}
          title={
            speechSupported ? `Pronounce ${word.term}` : 'Pronunciation is not available in this browser'
          }
          aria-label={`Pronounce ${word.term}`}
          className="grid size-10 place-items-center rounded-xl text-ink-secondary transition-colors hover:bg-lexora-soft hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-secondary"
        >
            <Volume2 size={19} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <h2 className="text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
              {word.term}
            </h2>
            <span className="font-mono text-sm text-ink-muted">{word.phonetic}</span>
            <span className="rounded-full bg-lexora-bg px-2.5 py-1 text-xs font-bold text-ink-secondary capitalize">
              {word.partOfSpeech}
            </span>
          </div>

          <p className="mt-4 max-w-prose text-base leading-relaxed text-ink-secondary">
            {word.definition}{' '}
            {speechSupported && word.definition ? (
              <button
                type="button"
                onClick={() => speakText(word.definition)}
                aria-label="Listen to the definition"
                className="inline-flex items-center gap-1 align-middle text-[11px] font-extrabold tracking-wider text-lexora uppercase transition-colors hover:text-lexora-dark focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
              >
                <Volume2 size={12} strokeWidth={2.5} aria-hidden="true" />
                Listen
              </button>
            ) : null}
          </p>

          <blockquote className="mt-6 rounded-r-2xl border-l-4 border-lexora bg-lexora-bg px-5 py-4">
            <p className="text-base leading-relaxed text-ink-primary">
              {highlightTerm(word.exampleSentence, word.term)}
            </p>
            <footer className="mt-2 flex items-center gap-3">
              <span className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
                Example in context
              </span>
              {speechSupported && word.exampleSentence ? (
                <button
                  type="button"
                  onClick={() => speakText(word.exampleSentence)}
                  aria-label="Listen to the example sentence"
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold tracking-wider text-lexora uppercase transition-colors hover:text-lexora-dark focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                >
                  <Volume2 size={12} strokeWidth={2.5} aria-hidden="true" />
                  Listen
                </button>
              ) : null}
            </footer>
          </blockquote>
        </div>

        <div className="lg:col-span-5">
          <div className="space-y-5 rounded-2xl bg-lexora-bg p-5">
            <div>
              <h3 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                Natural collocations
              </h3>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {word.collocations.map((collocation) => (
                  <li
                    key={collocation}
                    className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-bold text-ink-primary"
                  >
                    {collocation}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-border-subtle pt-4">
              <h3 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                Synonyms
              </h3>
              <p className="mt-1.5 text-sm text-ink-secondary">{word.synonyms.join(' · ')}</p>
            </div>

            {word.confusingWith ? (
              <div className="border-t border-border-subtle pt-4">
                <h3 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                  Don&rsquo;t confuse with “{word.confusingWith.term}”
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  {word.confusingWith.note}
                </p>
              </div>
            ) : null}

            <div className="border-t border-border-subtle pt-4">
              <p className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                Memory strength estimate
              </p>
              <ProgressBar
                className="mt-2"
                value={memoryStrength}
                label={`Memory strength estimate for ${word.term}`}
                showValue
              />
              <p className="mt-1.5 text-xs text-ink-muted">
                Estimated from its review schedule — not a test score.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

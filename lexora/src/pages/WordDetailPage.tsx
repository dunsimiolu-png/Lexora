import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pencil, Play, Star, Trash2, Volume2 } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';
import { PronounceCheckButton } from '../components/ui/PronounceCheckButton';
import { StatusPill } from '../components/ui/StatusPill';
import {
  cardStateLabel,
  getCardStatus,
  getMasteryPercent,
  isDue,
} from '../lib/reviewScheduler';
import { formatDate, formatDateTime } from '../utils/formatDateTime';
import { highlightTerm } from '../utils/highlightTerm';
import { isSpeechSynthesisSupported, speakText, speakTerm } from '../utils/pronounce';
import type { VocabularyWord } from '../types/vocabulary';

/**
 * Word detail page: everything known about one word — meaning in
 * context, collocations, confusions — plus its live schedule state
 * (status, memory-strength estimate, interval/ease, next due) and
 * actions: review now (when due or new), pronounce, delete.
 */

interface WordDetailPageProps {
  word: VocabularyWord;
  collectionName?: string;
  onBack: () => void;
  onReview: () => void;
  onEdit: () => void;
  onToggleFlagged: () => void;
  onDelete: () => void;
}

export function WordDetailPage({ word, collectionName, onBack, onReview, onEdit, onToggleFlagged, onDelete }: WordDetailPageProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteConfirmRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (confirmingDelete) deleteConfirmRef.current?.focus();
  }, [confirmingDelete]);
  const now = new Date();
  const { schedule } = word;
  const status = getCardStatus(schedule);
  const mastery = getMasteryPercent(schedule);
  const dueOrNew = schedule.state === 'new' || isDue(schedule, now);
  const speechSupported = isSpeechSynthesisSupported();

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-secondary transition-colors hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to My Vocabulary
      </button>

      <PageHeader
        title={word.term}
        subtitle={[word.phonetic, word.partOfSpeech, collectionName]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <>
            <button
              type="button"
              onClick={onToggleFlagged}
              aria-pressed={word.flagged === true}
              aria-label={word.flagged ? `Remove flag from ${word.term}` : `Flag ${word.term} as difficult`}
              title={word.flagged ? 'Flagged as difficult' : 'Flag as difficult'}
              className="grid size-10 place-items-center rounded-xl border border-border-subtle bg-surface text-ink-secondary transition-colors hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
            >
              <Star
                aria-hidden="true"
                className={`size-4.5 ${word.flagged ? 'fill-lexora-yellow text-flame' : ''}`}
              />
            </button>
            {speechSupported ? (
              <Button variant="secondary" icon={Volume2} onClick={() => speakTerm(word.term)}>
                Pronounce
              </Button>
            ) : null}
            <PronounceCheckButton term={word.term} />
            <Button variant="secondary" icon={Pencil} onClick={onEdit}>
              Edit word
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <StatusPill status={status} />
        <span className="text-sm text-ink-secondary">
          {cardStateLabel(schedule.state)}
          {schedule.intervalDays > 0 ? ` · interval ${schedule.intervalDays}d` : ''} · ease{' '}
          {schedule.easeFactor.toFixed(2)}
        </span>
        <span className="text-sm text-ink-secondary">
          {schedule.dueAt ? `Next review ${formatDateTime(schedule.dueAt)}` : 'Not scheduled yet'}
        </span>
        <span className="text-sm text-ink-muted">Added {formatDate(word.addedAt)}</span>
      </div>

      <section
        aria-label="Meaning and usage"
        className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
      >
        <h2 className="flex items-center gap-3 text-xs font-extrabold tracking-wider text-ink-muted uppercase">
          Definition
          {speechSupported && word.definition ? (
            <button
              type="button"
              onClick={() => speakText(word.definition)}
              aria-label="Listen to the definition"
              className="inline-flex items-center gap-1 text-[11px] font-extrabold tracking-wider text-lexora normal-case transition-colors hover:text-lexora-dark focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
            >
              <Volume2 size={12} strokeWidth={2.5} aria-hidden="true" />
              Listen
            </button>
          ) : null}
        </h2>
        <p className="mt-2 text-lg leading-relaxed font-semibold text-ink-primary">
          {word.definition}
        </p>

        {word.exampleSentence ? (
          <>
            <h3 className="mt-6 flex items-center gap-3 text-xs font-extrabold tracking-wider text-ink-muted uppercase">
              Example in context
              {speechSupported ? (
                <button
                  type="button"
                  onClick={() => speakText(word.exampleSentence)}
                  aria-label="Listen to the example sentence"
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold tracking-wider text-lexora normal-case transition-colors hover:text-lexora-dark focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                >
                  <Volume2 size={12} strokeWidth={2.5} aria-hidden="true" />
                  Listen
                </button>
              ) : null}
            </h3>
            <p className="mt-2 leading-relaxed text-ink-secondary">
              {highlightTerm(word.exampleSentence, word.term)}
            </p>
          </>
        ) : null}

        {word.collocations.length > 0 ? (
          <>
            <h3 className="mt-6 text-xs font-extrabold tracking-wider text-ink-muted uppercase">
              Natural collocations
            </h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {word.collocations.map((collocation) => (
                <li
                  key={collocation}
                  className="rounded-lg border border-border-subtle bg-lexora-bg px-2.5 py-1 text-sm font-semibold text-ink-primary"
                >
                  {collocation}
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {word.synonyms.length > 0 ? (
          <>
            <h3 className="mt-6 text-xs font-extrabold tracking-wider text-ink-muted uppercase">
              Synonyms
            </h3>
            <p className="mt-2 text-ink-secondary">{word.synonyms.join(' · ')}</p>
          </>
        ) : null}

        {word.confusingWith?.term && word.confusingWith?.note ? (
          <>
            <h3 className="mt-6 text-xs font-extrabold tracking-wider text-ink-muted uppercase">
              Don’t confuse with “{word.confusingWith.term}”
            </h3>
            <p className="mt-2 leading-relaxed text-ink-secondary">{word.confusingWith.note}</p>
          </>
        ) : null}
      </section>

      <section
        aria-label="Review progress"
        className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
      >
        <h2 className="text-xs font-extrabold tracking-wider text-ink-muted uppercase">
          Memory strength estimate
        </h2>
        <ProgressBar
          value={mastery}
          showValue
          label={`Memory strength estimate for ${word.term}`}
          className="mt-3"
        />
        <p className="mt-2 text-sm text-ink-secondary">
          Estimated from its review schedule — not a test score.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border-subtle pt-5">
          {dueOrNew ? (
            <Button variant="primary" icon={Play} onClick={onReview}>
              Review now
            </Button>
          ) : (
            <p className="text-sm font-bold text-ink-secondary">
              Not due yet — next review {schedule.dueAt ? formatDateTime(schedule.dueAt) : ''}.
            </p>
          )}

          {confirmingDelete ? (
            <>
              <span ref={deleteConfirmRef} tabIndex={-1} className="text-sm font-bold text-error-ink outline-none" role="alert">
                Delete “{word.term}” permanently? Its review history goes too.
              </span>
              <Button variant="secondary" onClick={() => setConfirmingDelete(false)}>
                Keep word
              </Button>
              <Button variant="danger" icon={Trash2} onClick={onDelete}>
                Delete
              </Button>
            </>
          ) : (
            <Button variant="secondary" icon={Trash2} onClick={() => setConfirmingDelete(true)}>
              Delete word
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

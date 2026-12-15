import { Fragment } from 'react';
import { ChevronDown, Eye, Pencil, SearchX, Star, Volume2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { ProgressBar } from '../ui/ProgressBar';
import { StatusPill } from '../ui/StatusPill';
import {
  cardStateLabel,
  getCardStatus,
  getMasteryPercent,
  isDue,
} from '../../lib/reviewScheduler';
import { highlightTerm } from '../../utils/highlightTerm';
import { isSpeechSynthesisSupported, speakTerm, speakText } from '../../utils/pronounce';
import { formatDate, formatDateTime } from '../../utils/formatDateTime';
import type { Collection, PartOfSpeech, VocabularyWord } from '../../types/vocabulary';

export interface VocabTableProps {
  /** The current page of filtered words. */
  words: VocabularyWord[];
  /** All collections, used to resolve each word's collection chip. */
  collections: Collection[];
  /** Open the word detail page (term click). */
  onOpenWord: (wordId: string) => void;
  /** Id of the expanded word, or null when nothing is expanded. */
  expandedId: string | null;
  onToggleExpand: (id: string) => void;
  /** Reset every filter — used by the empty state. */
  onClearFilters: () => void;
  /** Open the word form in edit mode. */
  onEditWord: (wordId: string) => void;
  /** Toggle a word's flagged (starred) state. */
  onToggleFlagged?: (wordId: string) => void;
  /** True when the library itself is empty (not just filtered empty). */
  libraryEmpty: boolean;
  /** Open the Add Word dialog (empty-library state). */
  onAddWord: () => void;
}

const posLabels: Record<PartOfSpeech, string> = {
  noun: 'noun',
  verb: 'verb',
  adjective: 'adj.',
  adverb: 'adv.',
  phrase: 'phrase',
};

const headerClasses =
  'py-3 text-[11px] font-extrabold tracking-wider text-ink-muted uppercase';

const detailLabelClasses =
  'text-[11px] font-extrabold tracking-wider text-ink-muted uppercase';

const actionButtonClasses =
  'grid size-10 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-lexora-soft hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-secondary';

/** Star toggle marking a word for focused review (flagged). */
function FlagStarButton({
  word,
  onToggleFlagged,
  className = '',
}: {
  word: VocabularyWord;
  onToggleFlagged?: (wordId: string) => void;
  className?: string;
}) {
  if (!onToggleFlagged) return null;
  const flagged = word.flagged === true;
  return (
    <button
      type="button"
      onClick={() => onToggleFlagged(word.id)}
      aria-pressed={flagged}
      aria-label={flagged ? `Unflag ${word.term}` : `Flag ${word.term} for focused review`}
      title={flagged ? 'Flagged — click to unflag' : 'Flag for focused review'}
      className={`grid size-10 shrink-0 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${className} ${
        flagged ? 'text-amber-ink hover:bg-lexora-yellow-soft' : 'text-ink-muted hover:bg-lexora-soft hover:text-lexora'
      }`}
    >
      <Star aria-hidden="true" className="size-4" fill={flagged ? 'currentColor' : 'none'} />
    </button>
  );
}

/**
 * The word table (desktop) and stacked card list (below lg). Row actions
 * are only real ones: pronunciation (browser speech), flagging, editing,
 * and expanding an inline detail panel with the example sentence,
 * synonyms, collocations, review progress and next-review timing.
 */
export function VocabTable({
  words,
  collections,
  expandedId,
  onToggleExpand,
  onClearFilters,
  onOpenWord,
  onEditWord,
  onToggleFlagged,
  libraryEmpty,
  onAddWord,
}: VocabTableProps) {
  const speechSupported = isSpeechSynthesisSupported();
  // One `now` for the whole render: every row judges due-ness against
  // the same instant instead of sampling the clock per row.
  const now = new Date();

  const emptyState = (
    <div className="py-14 text-center">
      <SearchX size={28} strokeWidth={2} aria-hidden="true" className="mx-auto text-ink-muted" />
      {libraryEmpty ? (
        <>
          <p className="mt-3 font-extrabold text-ink-primary">No words yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-secondary">
            Your library is empty. Add a word, or import a list to get started.
          </p>
          <div className="mt-4 flex justify-center">
            <Button variant="primary" size="sm" onClick={onAddWord}>
              Add your first word
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 font-extrabold text-ink-primary">No words match your filters</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-secondary">
            Try a different search, or clear the filters to see your whole list again.
          </p>
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <>
      {/* Stacked cards below lg — the wide table is unusable at 375px. */}
      <div className="lg:hidden">
        {words.length === 0 ? (
          <div className="px-5">{emptyState}</div>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {words.map((word) => {
              const status = getCardStatus(word.schedule);
              const dueNow = isDue(word.schedule, now);
              const collection = collections.find((c) => c.id === word.collectionId);
              return (
                <li key={word.id} className="px-5 py-4">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenWord(word.id)}
                        aria-label={`View details for ${word.term}`}
                        className="text-left text-base font-extrabold break-words text-ink-primary focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                      >
                        {word.term}
                      </button>
                      {[word.phonetic, posLabels[word.partOfSpeech]].filter(Boolean).length > 0 ? (
                        <p className="mt-0.5 font-mono text-xs text-ink-muted">
                          {[word.phonetic, posLabels[word.partOfSpeech]].filter(Boolean).join(' · ')}
                        </p>
                      ) : null}
                    </div>
                    <StatusPill status={status} />
                    <FlagStarButton word={word} onToggleFlagged={onToggleFlagged} />
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-secondary">
                    {word.definition}
                  </p>
                  <ProgressBar
                    className="mt-3"
                    value={getMasteryPercent(word.schedule)}
                    label={`Review progress for ${word.term}`}
                    tone={status === 'mastered' ? 'success' : 'primary'}
                  />
                  <p className="mt-2 text-xs font-bold">
                    {word.schedule.state === 'new' ? (
                      <span className="text-ink-muted">New — not scheduled yet</span>
                    ) : dueNow ? (
                      <span className="text-amber-ink">Due now</span>
                    ) : (
                      <span className="text-ink-muted">
                        Next review {word.schedule.dueAt ? formatDateTime(word.schedule.dueAt) : '—'}
                      </span>
                    )}
                    {collection ? <span className="font-semibold text-ink-muted"> · {collection.shortName}</span> : null}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button variant="secondary" size="sm" icon={Eye} onClick={() => onOpenWord(word.id)}>
                      Details
                    </Button>
                    <Button variant="secondary" size="sm" icon={Pencil} onClick={() => onEditWord(word.id)}>
                      Edit
                    </Button>
                    <button
                      type="button"
                      onClick={() => speakTerm(word.term)}
                      disabled={!speechSupported}
                      aria-label={`Pronounce ${word.term}`}
                      className="grid size-11 place-items-center rounded-xl border border-border-subtle bg-surface text-ink-secondary transition-colors hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:opacity-40"
                    >
                      <Volume2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-190 border-collapse text-left" aria-label="Saved words">
        <thead>
          <tr className="border-b border-border-subtle bg-lexora-bg/60">
            <th scope="col" className={`${headerClasses} pr-2 pl-5`}>
              Word
            </th>
            <th scope="col" className={`${headerClasses} hidden px-2 md:table-cell`}>
              Pronunciation
            </th>
            <th scope="col" className={`${headerClasses} hidden px-2 sm:table-cell`}>
              POS
            </th>
            <th scope="col" className={`${headerClasses} px-2`}>
              Definition
            </th>
            <th scope="col" className={`${headerClasses} hidden px-2 lg:table-cell`}>
              Collection
            </th>
            <th scope="col" className={`${headerClasses} px-2`}>
              Status
            </th>
            <th scope="col" className={`${headerClasses} hidden px-2 xl:table-cell`}>
              Added
            </th>
            <th scope="col" className={`${headerClasses} pr-5 pl-2 text-right`}>
              Actions
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-border-subtle text-sm">
          {words.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-5">
                {emptyState}
              </td>
            </tr>
          ) : (
            words.map((word) => {
              const status = getCardStatus(word.schedule);
              const dueNow = isDue(word.schedule, now);
              const collection = collections.find((c) => c.id === word.collectionId);
              const isExpanded = word.id === expandedId;

              return (
                <Fragment key={word.id}>
                  <tr
                    className={`transition-colors hover:bg-lexora-bg/70 ${
                      isExpanded ? 'bg-lexora-bg/70' : ''
                    }`}
                  >
                    <td className="py-4 pr-3 pl-5 font-bold whitespace-nowrap text-ink-primary">
                      <div className="flex items-center gap-1">
                        <FlagStarButton word={word} onToggleFlagged={onToggleFlagged} />
                        <button
                          type="button"
                          onClick={() => onOpenWord(word.id)}
                          aria-label={`View details for ${word.term}`}
                          className="transition-colors hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                        >
                          {word.term}
                        </button>
                      </div>
                    </td>
                    <td className="hidden px-2 py-4 font-mono text-xs whitespace-nowrap text-ink-muted md:table-cell">
                      {word.phonetic}
                    </td>
                    <td className="hidden px-2 py-4 whitespace-nowrap text-ink-secondary sm:table-cell">
                      {posLabels[word.partOfSpeech]}
                    </td>
                    <td className="max-w-80 px-2 py-4 text-ink-secondary">
                      <span className="line-clamp-2 leading-relaxed">{word.definition}</span>
                    </td>
                    <td className="hidden px-2 py-4 whitespace-nowrap lg:table-cell">
                      {collection ? (
                        <span className="rounded-lg border border-border-subtle bg-lexora-bg px-2.5 py-1 text-xs font-semibold text-ink-primary">
                          {collection.shortName}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-4 whitespace-nowrap">
                      <StatusPill status={status} />
                    </td>
                    <td className="hidden px-2 py-4 font-mono text-xs whitespace-nowrap text-ink-muted tabular-nums xl:table-cell">
                      {formatDate(word.addedAt)}
                    </td>
                    <td className="py-4 pr-5 pl-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => speakTerm(word.term)}
                          disabled={!speechSupported}
                          title={
                            speechSupported
                              ? `Pronounce ${word.term}`
                              : 'Pronunciation is not available in this browser'
                          }
                          aria-label={`Pronounce ${word.term}`}
                          className={actionButtonClasses}
                        >
                          <Volume2 size={17} strokeWidth={2.25} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleExpand(word.id)}
                          aria-expanded={isExpanded}
                          aria-controls={`word-detail-${word.id}`}
                          aria-label={`${isExpanded ? 'Collapse' : 'Expand'} details for ${word.term}`}
                          className={actionButtonClasses}
                        >
                          <ChevronDown
                            size={17}
                            strokeWidth={2.25}
                            aria-hidden="true"
                            className={`transition-transform duration-200 motion-reduce:transition-none ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {isExpanded ? (
                    <tr id={`word-detail-${word.id}`} className="bg-lexora-bg/60">
                      <td colSpan={8} className="px-5 py-5 sm:px-8">
                        <p className="mb-4 font-mono text-xs text-ink-muted md:hidden">
                          {word.phonetic} · {posLabels[word.partOfSpeech]}
                          {collection ? ` · ${collection.shortName}` : ''}
                        </p>
                        <div className="grid gap-6 md:grid-cols-3">
                          <div>
                            <h3 className={`${detailLabelClasses} flex items-center gap-2`}>
                              Example in context
                              {speechSupported && word.exampleSentence ? (
                                <button
                                  type="button"
                                  onClick={() => speakText(word.exampleSentence)}
                                  aria-label={`Listen to the example sentence for ${word.term}`}
                                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold tracking-wider text-lexora normal-case transition-colors hover:bg-lexora-soft focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                                >
                                  <Volume2 size={12} strokeWidth={2.5} aria-hidden="true" />
                                  Listen
                                </button>
                              ) : null}
                            </h3>
                            <p className="mt-2 text-sm leading-relaxed text-ink-primary">
                              {highlightTerm(word.exampleSentence, word.term)}
                            </p>
                          </div>

                          <div>
                            {word.synonyms.length > 0 ? (
                              <>
                                <h3 className={detailLabelClasses}>Synonyms</h3>
                                <p className="mt-2 text-sm text-ink-secondary">
                                  {word.synonyms.join(' · ')}
                                </p>
                              </>
                            ) : null}
                            {word.confusingWith ? (
                              <div className="mt-4">
                                <h3 className={detailLabelClasses}>
                                  Don&rsquo;t confuse with “{word.confusingWith.term}”
                                </h3>
                                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                                  {word.confusingWith.note}
                                </p>
                              </div>
                            ) : null}
                          </div>

                          <div>
                            {word.collocations.length > 0 ? (
                              <>
                                <h3 className={detailLabelClasses}>Natural collocations</h3>
                                <ul className="mt-2 flex flex-wrap gap-2">
                                  {word.collocations.map((collocation) => (
                                    <li
                                      key={collocation}
                                      className="rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-xs font-bold text-ink-primary"
                                    >
                                      {collocation}
                                    </li>
                                  ))}
                                </ul>
                              </>
                            ) : null}
                            <h3 className={`${detailLabelClasses} mt-5`}>Review progress</h3>
                            <ProgressBar
                              className="mt-2"
                              value={getMasteryPercent(word.schedule)}
                              label={`Review progress for ${word.term}`}
                              tone={status === 'mastered' ? 'success' : 'primary'}
                              showValue
                            />
                            <p className="mt-2 text-xs font-bold">
                              {word.schedule.state === 'new' ? (
                                <span className="text-ink-muted">New — not scheduled yet</span>
                              ) : dueNow ? (
                                <span className="text-amber-ink">Due now</span>
                              ) : (
                                <span className="text-ink-muted">
                                  Next review{' '}
                                  {word.schedule.dueAt ? formatDateTime(word.schedule.dueAt) : '—'}
                                </span>
                              )}
                            </p>
                            <p className="mt-1 text-xs text-ink-muted">
                              {cardStateLabel(word.schedule.state)} ·{' '}
                              {word.schedule.intervalDays === 0
                                ? 'learning step'
                                : `interval ${word.schedule.intervalDays}d`}{' '}
                              · ease {word.schedule.easeFactor.toFixed(2)}
                            </p>
                            <div className="mt-3">
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={Pencil}
                                onClick={() => onEditWord(word.id)}
                              >
                                Edit word
                              </Button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
      </div>
    </>
  );
}

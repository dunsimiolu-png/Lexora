import { Fragment } from 'react';
import { ChevronDown, SearchX, Volume2 } from 'lucide-react';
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
import { isSpeechSynthesisSupported, speakTerm } from '../../utils/pronounce';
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
  'grid size-9 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-lexora-soft hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-secondary';

/**
 * The word table. Row actions are only real ones: pronunciation (browser
 * speech) and expanding an inline detail panel with the example sentence,
 * synonyms, collocations, review progress and next-review timing.
 */
export function VocabTable({
  words,
  collections,
  expandedId,
  onToggleExpand,
  onClearFilters,
  onOpenWord,
}: VocabTableProps) {
  const speechSupported = isSpeechSynthesisSupported();
  // One `now` for the whole render: every row judges due-ness against
  // the same instant instead of sampling the clock per row.
  const now = new Date();

  return (
    <div className="overflow-x-auto">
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
              <td colSpan={8} className="px-5 py-14 text-center">
                <SearchX size={28} strokeWidth={2} aria-hidden="true" className="mx-auto text-ink-muted" />
                <p className="mt-3 font-extrabold text-ink-primary">No words match your filters</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-ink-secondary">
                  Try a different search, or clear the filters to see your whole list again.
                </p>
                <div className="mt-4 flex justify-center">
                  <Button variant="secondary" size="sm" onClick={onClearFilters}>
                    Clear filters
                  </Button>
                </div>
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
                      <button
                        type="button"
                        onClick={() => onOpenWord(word.id)}
                        aria-label={`View details for ${word.term}`}
                        className="transition-colors hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                      >
                        {word.term}
                      </button>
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
                            <h3 className={detailLabelClasses}>Example in context</h3>
                            <p className="mt-2 text-sm leading-relaxed text-ink-primary">
                              {highlightTerm(word.exampleSentence, word.term)}
                            </p>
                          </div>

                          <div>
                            <h3 className={detailLabelClasses}>Synonyms</h3>
                            <p className="mt-2 text-sm text-ink-secondary">
                              {word.synonyms.join(' · ')}
                            </p>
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
  );
}

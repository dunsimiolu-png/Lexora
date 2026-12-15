import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '../ui/Button';
import type { Collection, PartOfSpeech } from '../../types/vocabulary';

/** Fields collected by the Add Word form (id/schedule/addedAt are derived). */
export interface NewWordDraft {
  term: string;
  phonetic: string;
  partOfSpeech: PartOfSpeech;
  definition: string;
  exampleSentence: string;
  synonyms: string[];
  collocations: string[];
  collectionId: string;
}

interface AddWordModalProps {
  collections: Collection[];
  onClose: () => void;
  onSubmit: (draft: NewWordDraft) => void;
}

const PARTS_OF_SPEECH: PartOfSpeech[] = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];

const inputClasses =
  'w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none';

const labelClasses = 'block text-xs font-extrabold tracking-wider text-ink-muted uppercase';

const parseList = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * Add Word dialog: captures a new vocabulary item. Term and definition
 * are required; the rest is optional (phonetic defaults derived from
 * the term being absent — speech still works from the term itself).
 * Escape and backdrop click dismiss; focus starts on the term field.
 */
export function AddWordModal({ collections, onClose, onSubmit }: AddWordModalProps) {
  const [term, setTerm] = useState('');
  const [phonetic, setPhonetic] = useState('');
  const [partOfSpeech, setPartOfSpeech] = useState<PartOfSpeech>('noun');
  const [definition, setDefinition] = useState('');
  const [exampleSentence, setExampleSentence] = useState('');
  const [synonyms, setSynonyms] = useState('');
  const [collocations, setCollocations] = useState('');
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const termRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    termRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (term.trim() === '' || definition.trim() === '') {
      setError('A word and its definition are both required.');
      return;
    }
    onSubmit({
      term: term.trim(),
      phonetic: phonetic.trim(),
      partOfSpeech,
      definition: definition.trim(),
      exampleSentence: exampleSentence.trim(),
      synonyms: parseList(synonyms),
      collocations: parseList(collocations),
      collectionId,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-primary/40 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-word-title"
        className="w-full max-w-lg rounded-2xl border border-border-subtle bg-surface p-6 shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="add-word-title" className="text-xl font-extrabold text-ink-primary">
            Add a word
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add word dialog"
            className="grid size-9 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-lexora-soft hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-term" className={labelClasses}>
                Word *
              </label>
              <input
                id="new-term"
                ref={termRef}
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="e.g. ephemeral"
                className={inputClasses}
              />
            </div>
            <div>
              <label htmlFor="new-phonetic" className={labelClasses}>
                Pronunciation (IPA)
              </label>
              <input
                id="new-phonetic"
                value={phonetic}
                onChange={(event) => setPhonetic(event.target.value)}
                placeholder="/ɪˈfem.ər.əl/"
                className={inputClasses}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-pos" className={labelClasses}>
                Part of speech
              </label>
              <select
                id="new-pos"
                value={partOfSpeech}
                onChange={(event) => setPartOfSpeech(event.target.value as PartOfSpeech)}
                className={inputClasses}
              >
                {PARTS_OF_SPEECH.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-collection" className={labelClasses}>
                Collection
              </label>
              <select
                id="new-collection"
                value={collectionId}
                onChange={(event) => setCollectionId(event.target.value)}
                className={inputClasses}
              >
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="new-definition" className={labelClasses}>
              Definition *
            </label>
            <textarea
              id="new-definition"
              value={definition}
              onChange={(event) => setDefinition(event.target.value)}
              placeholder="What the word means, in your own words."
              rows={2}
              className={inputClasses}
            />
          </div>

          <div>
            <label htmlFor="new-example" className={labelClasses}>
              Example sentence
            </label>
            <textarea
              id="new-example"
              value={exampleSentence}
              onChange={(event) => setExampleSentence(event.target.value)}
              placeholder="A sentence that shows the word in real context."
              rows={2}
              className={inputClasses}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-synonyms" className={labelClasses}>
                Synonyms (comma-separated)
              </label>
              <input
                id="new-synonyms"
                value={synonyms}
                onChange={(event) => setSynonyms(event.target.value)}
                placeholder="short-lived, fleeting"
                className={inputClasses}
              />
            </div>
            <div>
              <label htmlFor="new-collocations" className={labelClasses}>
                Natural collocations (comma-separated)
              </label>
              <input
                id="new-collocations"
                value={collocations}
                onChange={(event) => setCollocations(event.target.value)}
                placeholder="ephemeral beauty"
                className={inputClasses}
              />
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-sm font-bold text-lexora-error">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Add word
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

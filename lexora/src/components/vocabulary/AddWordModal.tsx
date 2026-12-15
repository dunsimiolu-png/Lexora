import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { AiError, fetchWordDetails } from '../../lib/ai';
import { useDelayedFlag } from '../../hooks/useDelayedFlag';
import type { Collection, PartOfSpeech, VocabularyWord } from '../../types/vocabulary';

/** Fields collected by the word form (id/schedule/addedAt are derived or preserved). */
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

export interface WordFormExistingTerm {
  id: string;
  term: string;
  collectionId: string;
}

interface AddWordModalProps {
  collections: Collection[];
  /** Existing terms for the duplicate warning. */
  existingTerms: WordFormExistingTerm[];
  /** When set, the form edits this word (prefilled) instead of adding one. */
  initialWord?: VocabularyWord;
  /** Collection preselected in create mode (e.g. the active vocab filter). */
  defaultCollectionId?: string;
  onClose: () => void;
  onSubmit: (draft: NewWordDraft, options: { addAnother: boolean }) => void;
}

const PARTS_OF_SPEECH: PartOfSpeech[] = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];

const inputClasses =
  'w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none aria-[invalid=true]:border-lexora-error';

const labelClasses = 'block text-xs font-extrabold tracking-wider text-ink-muted uppercase';

const parseList = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const normalizeTerm = (value: string) => value.trim().toLowerCase();

/**
 * Add/Edit word dialog. Create mode collects a new word (optionally
 * "add another" in a row); edit mode prefills from an existing word and
 * the caller preserves its id/schedule. Term + definition are required;
 * closing with unsaved changes asks first. Focus handling lives in the
 * shared Dialog shell.
 */
export function AddWordModal({
  collections,
  existingTerms,
  initialWord,
  defaultCollectionId,
  onClose,
  onSubmit,
}: AddWordModalProps) {
  const isEditing = initialWord !== undefined;
  const [term, setTerm] = useState(initialWord?.term ?? '');
  const [phonetic, setPhonetic] = useState(initialWord?.phonetic ?? '');
  const [partOfSpeech, setPartOfSpeech] = useState<PartOfSpeech>(initialWord?.partOfSpeech ?? 'noun');
  const [definition, setDefinition] = useState(initialWord?.definition ?? '');
  const [exampleSentence, setExampleSentence] = useState(initialWord?.exampleSentence ?? '');
  const [synonyms, setSynonyms] = useState(initialWord?.synonyms.join(', ') ?? '');
  const [collocations, setCollocations] = useState(initialWord?.collocations.join(', ') ?? '');
  const [collectionId, setCollectionId] = useState(
    initialWord?.collectionId ?? defaultCollectionId ?? collections[0]?.id ?? '',
  );
  const [fieldErrors, setFieldErrors] = useState<{ term?: string; definition?: string }>({});
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiFilled, setAiFilled] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const termRef = useRef<HTMLInputElement>(null);
  const definitionRef = useRef<HTMLTextAreaElement>(null);
  const termValueRef = useRef(initialWord?.term ?? '');
  const aiControllerRef = useRef<AbortController | null>(null);
  const aiRunRef = useRef(0);
  const showAiSlowHint = useDelayedFlag(aiGenerating);

  const initialSnapshot = useMemo(
    () =>
      JSON.stringify({
        term: initialWord?.term ?? '',
        phonetic: initialWord?.phonetic ?? '',
        partOfSpeech: initialWord?.partOfSpeech ?? 'noun',
        definition: initialWord?.definition ?? '',
        exampleSentence: initialWord?.exampleSentence ?? '',
        synonyms: initialWord?.synonyms.join(', ') ?? '',
        collocations: initialWord?.collocations.join(', ') ?? '',
        collectionId: initialWord?.collectionId ?? defaultCollectionId ?? collections[0]?.id ?? '',
      }),
    [initialWord, defaultCollectionId, collections],
  );
  const isDirty =
    JSON.stringify({ term, phonetic, partOfSpeech, definition, exampleSentence, synonyms, collocations, collectionId }) !==
    initialSnapshot;

  const duplicate = useMemo(() => {
    const wanted = normalizeTerm(term);
    if (!wanted) return undefined;
    return existingTerms.find(
      (existing) => existing.id !== initialWord?.id && normalizeTerm(existing.term) === wanted,
    );
  }, [existingTerms, term, initialWord?.id]);
  const duplicateCollectionName = duplicate
    ? collections.find((collection) => collection.id === duplicate.collectionId)?.name
    : undefined;

  // Cancel any in-flight AI request when the dialog closes/unmounts.
  useEffect(() => () => aiControllerRef.current?.abort(), []);

  /**
   * Fill definition, IPA, POS, example, synonyms and collocations from AI.
   * A new run supersedes (aborts) the previous one, and a result is only
   * applied while the term field still holds the word it was generated
   * for — editing the word mid-generation never fills fields for the
   * wrong entry.
   */
  async function handleAiFill() {
    const wanted = term.trim();
    if (!wanted) {
      setFieldErrors((prev) => ({ ...prev, term: 'Type a word first, then generate its details.' }));
      termRef.current?.focus();
      return;
    }
    aiControllerRef.current?.abort();
    const controller = new AbortController();
    aiControllerRef.current = controller;
    aiRunRef.current += 1;
    const runId = aiRunRef.current;
    setAiGenerating(true);
    setAiError(null);
    setAiFilled(false);
    try {
      const details = await fetchWordDetails(wanted, controller.signal);
      if (aiRunRef.current !== runId) return;
      if (termValueRef.current.trim().toLowerCase() !== wanted.toLowerCase()) {
        setAiError('The word changed while generating, so nothing was filled in. Generate again for the current word.');
        return;
      }
      setPhonetic(details.phonetic);
      setPartOfSpeech(details.partOfSpeech);
      setDefinition(details.definition);
      setExampleSentence(details.exampleSentence);
      setSynonyms(details.synonyms.join(', '));
      setCollocations(details.collocations.join(', '));
      setFieldErrors((prev) => ({ ...prev, definition: undefined }));
      setAiFilled(true);
    } catch (error) {
      if (aiRunRef.current !== runId || controller.signal.aborted) return;
      setAiError(
        error instanceof AiError
          ? error.message
          : 'AI generation is unavailable right now. You can fill the form in manually.',
      );
    } finally {
      if (aiRunRef.current === runId) setAiGenerating(false);
    }
  }

  function requestClose() {
    if (isDirty) setConfirmingDiscard(true);
    else onClose();
  }

  function buildDraft(): NewWordDraft {
    return {
      term: term.trim(),
      phonetic: phonetic.trim(),
      partOfSpeech,
      definition: definition.trim(),
      exampleSentence: exampleSentence.trim(),
      synonyms: parseList(synonyms),
      collocations: parseList(collocations),
      collectionId,
    };
  }

  function handleSubmit(event: React.FormEvent, addAnother: boolean) {
    event.preventDefault();
    const errors: { term?: string; definition?: string } = {};
    if (term.trim() === '') errors.term = 'A word is required.';
    if (definition.trim() === '') errors.definition = 'A definition is required.';
    setFieldErrors(errors);
    if (errors.term) {
      termRef.current?.focus();
      return;
    }
    if (errors.definition) {
      definitionRef.current?.focus();
      return;
    }
    onSubmit(buildDraft(), { addAnother });
    if (addAnother) {
      // Stay open for the next word: keep collection + part of speech,
      // clear the rest, and restart at the term field.
      setTerm('');
      setPhonetic('');
      setDefinition('');
      setExampleSentence('');
      setSynonyms('');
      setCollocations('');
      setFieldErrors({});
      termRef.current?.focus();
    }
  }

  const title = isEditing ? 'Edit word' : 'Add a word';

  return (
    <Dialog
      title={title}
      closeLabel={isEditing ? 'Close edit word dialog' : 'Close add word dialog'}
      onClose={requestClose}
    >
      <form className="mt-5 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-term" className={labelClasses}>
              Word *
            </label>
            <input
              id="new-term"
              ref={termRef}
              value={term}
              onChange={(event) => {
                termValueRef.current = event.target.value;
                setTerm(event.target.value);
                if (fieldErrors.term) setFieldErrors((prev) => ({ ...prev, term: undefined }));
              }}
              placeholder="e.g. ephemeral"
              aria-invalid={fieldErrors.term ? true : undefined}
              aria-describedby={fieldErrors.term ? 'word-term-error' : undefined}
              className={inputClasses}
            />
            {fieldErrors.term ? (
              <p id="word-term-error" role="alert" className="mt-1.5 text-sm font-bold text-error-ink">
                {fieldErrors.term}
              </p>
            ) : null}
            <div className="mt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Sparkles}
                disabled={aiGenerating}
                onClick={() => void handleAiFill()}
              >
                {aiGenerating ? 'Generating…' : 'Generate details with AI'}
              </Button>
              {aiFilled && !aiGenerating && (
                <p role="status" className="mt-1.5 text-sm font-bold text-success-ink">
                  Filled in — check anything you’d like to tweak, then Save.
                </p>
              )}
              {aiError && !aiGenerating && (
                <p role="alert" className="mt-1.5 text-sm font-bold text-error-ink">
                  {aiError}
                </p>
              )}
              {aiGenerating && showAiSlowHint && (
                <p role="status" className="mt-1.5 text-sm text-ink-secondary">
                  Still generating — the AI can take a few seconds…
                </p>
              )}
            </div>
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

        {duplicate ? (
          <p role="status" className="rounded-xl bg-lexora-yellow-soft px-4 py-3 text-sm font-bold text-amber-ink">
            “{duplicate.term}” already exists
            {duplicateCollectionName ? ` in ${duplicateCollectionName}` : ''}. Saving{' '}
            {isEditing ? 'with this term' : 'again'} creates a duplicate entry.
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-pos" className={labelClasses}>
              Part of speech
            </label>
            <select
              id="new-pos"
              value={partOfSpeech}
              onChange={(event) => setPartOfSpeech(event.target.value as PartOfSpeech)}
              className={`${inputClasses} pr-10`}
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
              className={`${inputClasses} pr-10`}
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
            ref={definitionRef}
            value={definition}
            onChange={(event) => {
              setDefinition(event.target.value);
              if (fieldErrors.definition)
                setFieldErrors((prev) => ({ ...prev, definition: undefined }));
            }}
            placeholder="What the word means, in your own words."
            rows={2}
            aria-invalid={fieldErrors.definition ? true : undefined}
            aria-describedby={fieldErrors.definition ? 'word-definition-error' : undefined}
            className={inputClasses}
          />
          {fieldErrors.definition ? (
            <p id="word-definition-error" role="alert" className="mt-1.5 text-sm font-bold text-error-ink">
              {fieldErrors.definition}
            </p>
          ) : null}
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

        {confirmingDiscard ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-lexora-error-soft px-4 py-3">
            <p role="alert" className="text-sm font-bold text-error-ink">
              Discard your {isEditing ? 'changes' : 'word'}?
            </p>
            <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmingDiscard(false)}>
              Keep editing
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={onClose}>
              Discard
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <Button type="button" variant="secondary" onClick={requestClose}>
              Cancel
            </Button>
            {!isEditing ? (
              <Button
                type="button"
                variant="secondary"
                onClick={(event) => handleSubmit(event, true)}
              >
                Add word &amp; add another
              </Button>
            ) : null}
            <Button type="submit" variant="primary" onClick={(event) => handleSubmit(event, false)}>
              {isEditing ? 'Save changes' : 'Add word'}
            </Button>
          </div>
        )}
      </form>
    </Dialog>
  );
}

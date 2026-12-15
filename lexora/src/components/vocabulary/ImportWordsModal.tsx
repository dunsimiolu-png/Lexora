import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { dedupeImportRows, findBareTerms, parseImportText, type ImportRow } from '../../lib/importWords';
import { fetchWordDetailsMany } from '../../lib/ai';
import type { Collection } from '../../types/vocabulary';

interface ImportWordsModalProps {
  collections: Collection[];
  /** Terms already in the library, for duplicate detection. */
  existingTerms: string[];
  onClose: () => void;
  onImport: (rows: ImportRow[], collectionId: string) => void;
}

const inputClasses =
  'w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none';

const labelClasses = 'block text-xs font-extrabold tracking-wider text-ink-muted uppercase';

/** Cap per AI-fill run: the provider is rate-limited, and larger pastes can import now and fill the rest by editing. */
const AI_FILL_LIMIT = 20;
const AI_FILL_CONCURRENCY = 3;

const normalize = (value: string) => value.trim().toLowerCase();

/**
 * Import words by pasting lines of `word — definition` (tab, pipe,
 * spaced em dash or comma separated; optional third column is an
 * example sentence). Preview shows what will be added, what is
 * malformed, and what is skipped as a duplicate before anything is saved.
 */
export function ImportWordsModal({ collections, existingTerms, onClose, onImport }: ImportWordsModalProps) {
  const [text, setText] = useState('');
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? '');
  const [aiRowsByTerm, setAiRowsByTerm] = useState<Map<string, ImportRow>>(new Map());
  const [aiRunning, setAiRunning] = useState(false);
  const [aiProgress, setAiProgress] = useState<{ done: number; total: number } | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  // Cancel any in-flight AI fill when the dialog closes/unmounts.
  useEffect(() => () => aiAbortRef.current?.abort(), []);

  const parsed = useMemo(() => parseImportText(text), [text]);
  const bareTerms = useMemo(() => findBareTerms(text), [text]);

  const parsedTerms = useMemo(() => new Set(parsed.rows.map((row) => normalize(row.term))), [parsed.rows]);
  const existingNormalized = useMemo(() => new Set(existingTerms.map(normalize)), [existingTerms]);

  /** Unique bare terms still needing definitions (not parsed, not in the library, not already filled). */
  const aiCandidates = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const bare of bareTerms) {
      const key = normalize(bare.term);
      if (seen.has(key) || parsedTerms.has(key) || existingNormalized.has(key) || aiRowsByTerm.has(key)) continue;
      seen.add(key);
      list.push(bare.term);
    }
    return list;
  }, [bareTerms, parsedTerms, existingNormalized, aiRowsByTerm]);

  // AI-filled rows count only while their bare line is still in the text,
  // so editing the paste can never import stale generated entries.
  const effectiveAiRows = useMemo(() => {
    const bareKeys = new Set(bareTerms.map((bare) => normalize(bare.term)));
    return [...aiRowsByTerm.entries()].filter(([key]) => bareKeys.has(key)).map(([, row]) => row);
  }, [aiRowsByTerm, bareTerms]);

  const { toImport, duplicates } = useMemo(
    () => dedupeImportRows([...parsed.rows, ...effectiveAiRows], existingTerms),
    [parsed.rows, effectiveAiRows, existingTerms],
  );

  const filledBareLines = useMemo(() => {
    const lines = new Set<number>();
    for (const bare of bareTerms) {
      if (aiRowsByTerm.has(normalize(bare.term))) lines.add(bare.line);
    }
    return lines;
  }, [bareTerms, aiRowsByTerm]);

  const visibleErrors = parsed.errors.filter((error) => !filledBareLines.has(error.line));

  async function handleAiFill() {
    if (aiRunning || aiCandidates.length === 0) return;
    const toGenerate = aiCandidates.slice(0, AI_FILL_LIMIT);
    const capped = aiCandidates.length > AI_FILL_LIMIT;
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiRunning(true);
    setAiNote(null);
    setAiProgress({ done: 0, total: toGenerate.length });
    try {
      const results = await fetchWordDetailsMany(toGenerate, {
        concurrency: AI_FILL_CONCURRENCY,
        signal: controller.signal,
        onProgress: (done, total) => setAiProgress({ done, total }),
      });
      let failed = 0;
      const filledRows: [string, ImportRow][] = [];
      for (const item of results) {
        if (item.ok) {
          filledRows.push([
            normalize(item.term),
            {
              term: item.term,
              definition: item.details.definition,
              exampleSentence: item.details.exampleSentence,
            },
          ]);
        } else {
          failed += 1;
        }
      }
      if (filledRows.length > 0) {
        setAiRowsByTerm((previous) => {
          const next = new Map(previous);
          for (const [key, row] of filledRows) next.set(key, row);
          return next;
        });
      }
      const notes: string[] = [];
      if (controller.signal.aborted) notes.push('Generation cancelled.');
      if (failed > 0) notes.push(`${failed} ${failed === 1 ? 'word' : 'words'} could not be generated — those lines still need definitions.`);
      if (capped) notes.push(`Only the first ${AI_FILL_LIMIT} bare words were generated (AI rate limits) — import these, then fill the rest by editing each word.`);
      if (notes.length > 0) setAiNote(notes.join(' '));
    } finally {
      setAiRunning(false);
      setAiProgress(null);
      aiAbortRef.current = null;
    }
  }

  function handleImport() {
    if (toImport.length === 0) return;
    onImport(toImport, collectionId);
  }

  return (
    <Dialog title="Import words" closeLabel="Close import words dialog" onClose={onClose}>
      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="import-text" className={labelClasses}>
            Words to import — one per line
          </label>
          <textarea
            id="import-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={'ephemeral — lasting a very short time\nmeticulous, very careful and precise | She kept meticulous notes.'}
            rows={7}
            aria-describedby="import-format-hint"
            className={`${inputClasses} mt-1.5 font-mono text-xs leading-relaxed`}
          />
          <p id="import-format-hint" className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Format per line: <span className="font-bold text-ink-secondary">word</span> then a tab,{' '}
            <span className="font-bold text-ink-secondary">|</span>,{' '}
            <span className="font-bold text-ink-secondary">—</span> or comma, then its definition. A
            third separated column becomes the example sentence. Duplicates are skipped.
          </p>
        </div>

        {bareTerms.length > 0 ? (
          <div className="rounded-xl border border-border-subtle px-4 py-3">
            {aiRunning ? (
              <div className="flex flex-wrap items-center gap-3">
                <p role="status" className="text-sm text-ink-secondary">
                  Generating definitions…{' '}
                  {aiProgress ? `${aiProgress.done} of ${aiProgress.total}` : ''}
                </p>
                <Button variant="ghost" size="sm" onClick={() => aiAbortRef.current?.abort()}>
                  Cancel
                </Button>
              </div>
            ) : aiCandidates.length > 0 ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="secondary" size="sm" icon={Sparkles} onClick={() => void handleAiFill()}>
                  Fill {aiCandidates.length} {aiCandidates.length === 1 ? 'word' : 'words'} with AI
                </Button>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {aiCandidates.length === 1 ? 'One line has' : `${aiCandidates.length} lines have`} no definition yet.
                  AI generates a definition and example for each bare word (only the words are sent) — check them
                  after importing.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-secondary">All bare words have definitions ready to import.</p>
            )}
            {aiNote && !aiRunning ? (
              <p role="status" className="mt-2 text-sm font-bold text-error-ink">
                {aiNote}
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="import-collection" className={labelClasses}>
            Add to collection
          </label>
          <select
            id="import-collection"
            value={collectionId}
            onChange={(event) => setCollectionId(event.target.value)}
            className={`${inputClasses} mt-1.5 pr-10`}
          >
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </select>
        </div>

        {text.trim() !== '' ? (
          <div className="rounded-xl bg-lexora-bg px-4 py-3 text-sm leading-relaxed text-ink-secondary" role="status">
            <span className="font-extrabold text-ink-primary">
              {toImport.length} {toImport.length === 1 ? 'word' : 'words'} ready to import
            </span>
            {duplicates.length > 0 ? (
              <>
                {' · '}
                {duplicates.length} duplicate{duplicates.length === 1 ? '' : 's'} skipped
              </>
            ) : null}
            {visibleErrors.length > 0 ? (
              <span className="font-bold text-error-ink">
                {' · '}
                {visibleErrors.length} line{visibleErrors.length === 1 ? '' : 's'} could not be used
              </span>
            ) : null}
            {toImport.length > 0 ? (
              <span className="block truncate pt-1 text-xs">
                {toImport.slice(0, 6).map((row) => row.term).join(', ')}
                {toImport.length > 6 ? ` and ${toImport.length - 6} more` : ''}
              </span>
            ) : null}
            {visibleErrors.slice(0, 3).map((error) => (
              <span key={error.line} className="block pt-1 text-xs">
                Line {error.line}: {error.reason}
              </span>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-3 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={toImport.length === 0} onClick={handleImport}>
            Import {toImport.length > 0 ? `${toImport.length} word${toImport.length === 1 ? '' : 's'}` : 'words'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

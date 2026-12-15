import { useMemo, useState } from 'react';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { dedupeImportRows, parseImportText, type ImportRow } from '../../lib/importWords';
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

/**
 * Import words by pasting lines of `word — definition` (tab, pipe,
 * spaced em dash or comma separated; optional third column is an
 * example sentence). Preview shows what will be added, what is
 * malformed, and what is skipped as a duplicate before anything is saved.
 */
export function ImportWordsModal({ collections, existingTerms, onClose, onImport }: ImportWordsModalProps) {
  const [text, setText] = useState('');
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? '');

  const parsed = useMemo(() => parseImportText(text), [text]);
  const { toImport, duplicates } = useMemo(
    () => dedupeImportRows(parsed.rows, existingTerms),
    [parsed.rows, existingTerms],
  );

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
            {parsed.errors.length > 0 ? (
              <span className="font-bold text-error-ink">
                {' · '}
                {parsed.errors.length} line{parsed.errors.length === 1 ? '' : 's'} could not be used
              </span>
            ) : null}
            {toImport.length > 0 ? (
              <span className="block truncate pt-1 text-xs">
                {toImport.slice(0, 6).map((row) => row.term).join(', ')}
                {toImport.length > 6 ? ` and ${toImport.length - 6} more` : ''}
              </span>
            ) : null}
            {parsed.errors.slice(0, 3).map((error) => (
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

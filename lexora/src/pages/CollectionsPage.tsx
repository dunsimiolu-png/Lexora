import { useState } from 'react';
import { FolderOpen, Pencil, Play, Plus, Target, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { buildReviewQueue, getCardStatus } from '../lib/reviewScheduler';
import type { Collection, VocabularyWord } from '../types/vocabulary';

/**
 * Collections: themed groups of words with real create/delete.
 * Deleting a collection reassigns its words to another collection
 * (handled in App) — words are never deleted with their collection.
 */

interface CollectionsPageProps {
  collections: Collection[];
  words: VocabularyWord[];
  onCreateCollection: (name: string, description: string) => void;
  onUpdateCollection: (id: string, name: string, description: string) => void;
  onDeleteCollection: (id: string) => void;
  onViewWords: (collectionId: string) => void;
  onOpenWord: (wordId: string) => void;
  /** Start a scoped review session over this collection's due/new cards. */
  onReviewCollection: (collectionId: string) => void;
  /** Open the Practice Centre scoped to this collection's words. */
  onPracticeCollection: (collection: Collection) => void;
}

export function CollectionsPage({
  collections,
  words,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection,
  onViewWords,
  onOpenWord,
  onReviewCollection,
  onPracticeCollection,
}: CollectionsPageProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  function nameClashes(candidate: string, excludeId?: string): boolean {
    const wanted = candidate.trim().toLowerCase();
    return collections.some(
      (collection) => collection.id !== excludeId && collection.name.toLowerCase() === wanted,
    );
  }

  function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim() === '') return;
    if (nameClashes(name)) {
      setCreateError(`A collection named “${name.trim()}” already exists.`);
      return;
    }
    setCreateError(null);
    onCreateCollection(name.trim(), description.trim());
    setName('');
    setDescription('');
  }

  function startEditing(collection: Collection) {
    setEditingId(collection.id);
    setEditName(collection.name);
    setEditDescription(collection.description);
    setEditError(null);
    setConfirmingDeleteId(null);
  }

  function saveEditing(id: string) {
    if (editName.trim() === '') {
      setEditError('A name is required.');
      return;
    }
    if (nameClashes(editName, id)) {
      setEditError(`Another collection is already named “${editName.trim()}”.`);
      return;
    }
    onUpdateCollection(id, editName.trim(), editDescription.trim());
    setEditingId(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Collections"
        subtitle="Organise your words into themed collections and study them together."
      />

      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-5 shadow-card sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="new-collection-name"
            className="block text-xs font-extrabold tracking-wider text-ink-muted uppercase"
          >
            New collection
          </label>
          <input
            id="new-collection-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setCreateError(null);
            }}
            placeholder="e.g. Travel & Culture"
            aria-invalid={createError ? true : undefined}
            aria-describedby={createError ? 'new-collection-error' : undefined}
            className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none aria-[invalid=true]:border-lexora-error"
          />
          {createError ? (
            <p id="new-collection-error" role="alert" className="mt-1.5 text-sm font-bold text-error-ink">
              {createError}
            </p>
          ) : null}
        </div>
        <div className="flex-1">
          <label
            htmlFor="new-collection-description"
            className="block text-xs font-extrabold tracking-wider text-ink-muted uppercase"
          >
            Description
          </label>
          <input
            id="new-collection-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this collection for?"
            className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
          />
        </div>
        <Button type="submit" variant="primary" icon={Plus} disabled={name.trim() === ''}>
          Create
        </Button>
      </form>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {collections.map((collection) => {
          const wordsInCollection = words.filter((word) => word.collectionId === collection.id);
          const mastered = wordsInCollection.filter(
            (word) => getCardStatus(word.schedule) === 'mastered',
          ).length;
          const dueCount = buildReviewQueue(wordsInCollection, new Date()).length;
          const isConfirming = confirmingDeleteId === collection.id;
          const isEditing = editingId === collection.id;
          const fallbackCollection = collections.find((candidate) => candidate.id !== collection.id);
          return (
            <section
              key={collection.id}
              aria-label={`Collection ${collection.name}`}
              className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="flex min-w-0 items-center gap-2 font-extrabold break-words text-ink-primary">
                  <FolderOpen aria-hidden="true" className="size-5 shrink-0 text-lexora" />
                  {collection.name}
                </h2>
                {!isConfirming && !isEditing ? (
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEditing(collection)}
                      aria-label={`Edit collection ${collection.name}`}
                      className="grid size-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-lexora-bg hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                    </button>
                    {collections.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setConfirmingDeleteId(collection.id)}
                        aria-label={`Delete collection ${collection.name}`}
                        aria-expanded={isConfirming}
                        className="grid size-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-lexora-error-soft hover:text-lexora-error focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    ) : (
                      <span className="px-1 text-xs text-ink-muted" title="Your last collection cannot be deleted">
                        Only collection
                      </span>
                    )}
                  </span>
                ) : null}
              </div>
              {isConfirming ? (
                <div className="mt-3 rounded-xl bg-lexora-error-soft px-4 py-3">
                  <p role="alert" className="text-sm font-bold text-error-ink">
                    Delete “{collection.name}”?
                  </p>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Its {wordsInCollection.length}{' '}
                    {wordsInCollection.length === 1 ? 'word' : 'words'} will move to{' '}
                    {fallbackCollection?.name ?? 'another collection'}. The words themselves are not deleted.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setConfirmingDeleteId(null)}>
                      Keep collection
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        onDeleteCollection(collection.id);
                        setConfirmingDeleteId(null);
                      }}
                    >
                      Delete collection
                    </Button>
                  </div>
                </div>
              ) : null}
              {isEditing ? (
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveEditing(collection.id);
                  }}
                >
                  <div>
                    <label htmlFor={`edit-collection-name-${collection.id}`} className="block text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                      Name
                    </label>
                    <input
                      id={`edit-collection-name-${collection.id}`}
                      value={editName}
                      onChange={(event) => {
                        setEditName(event.target.value);
                        setEditError(null);
                      }}
                      aria-invalid={editError ? true : undefined}
                      aria-describedby={editError ? `edit-collection-error-${collection.id}` : undefined}
                      className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none aria-[invalid=true]:border-lexora-error"
                    />
                  </div>
                  <div>
                    <label htmlFor={`edit-collection-desc-${collection.id}`} className="block text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                      Description
                    </label>
                    <input
                      id={`edit-collection-desc-${collection.id}`}
                      value={editDescription}
                      onChange={(event) => setEditDescription(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                    />
                  </div>
                  {editError ? (
                    <p id={`edit-collection-error-${collection.id}`} role="alert" className="text-sm font-bold text-error-ink">
                      {editError}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" variant="primary" size="sm">
                      Save changes
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : collection.description ? (
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {collection.description}
                </p>
              ) : null}
              <p className="mt-3 text-sm font-bold text-ink-secondary">
                {wordsInCollection.length} {wordsInCollection.length === 1 ? 'word' : 'words'} ·{' '}
                {mastered} mastered · {dueCount} due
              </p>

              {wordsInCollection.length > 0 ? (
                <ul className="mt-3 space-y-1 border-t border-border-subtle pt-3">
                  {wordsInCollection.slice(0, 5).map((word) => (
                    <li key={word.id}>
                      <button
                        type="button"
                        onClick={() => onOpenWord(word.id)}
                        className="w-full rounded-lg px-2 py-1.5 text-left font-semibold text-ink-primary transition-colors hover:bg-lexora-bg hover:text-lexora focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                      >
                        {word.term}
                      </button>
                    </li>
                  ))}
                  {wordsInCollection.length > 5 ? (
                    <li className="px-2 py-1 text-sm text-ink-muted">
                      +{wordsInCollection.length - 5} more
                    </li>
                  ) : null}
                </ul>
              ) : (
                <p className="mt-3 border-t border-border-subtle pt-3 text-sm text-ink-muted">
                  No words yet — add some and choose this collection.
                </p>
              )}

              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <Button variant="secondary" onClick={() => onViewWords(collection.id)}>
                  View in My Vocabulary
                </Button>
                <Button
                  variant="primary"
                  icon={Play}
                  disabled={dueCount === 0}
                  title={dueCount === 0 ? 'No cards due or new in this collection' : undefined}
                  onClick={() => onReviewCollection(collection.id)}
                >
                  Review due ({dueCount})
                </Button>
                <Button
                  variant="secondary"
                  icon={Target}
                  disabled={wordsInCollection.length === 0}
                  title={wordsInCollection.length === 0 ? 'Add words to this collection first' : undefined}
                  onClick={() => onPracticeCollection(collection)}
                >
                  Practice this collection
                </Button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

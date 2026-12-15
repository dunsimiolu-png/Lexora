import { useState } from 'react';
import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { getCardStatus } from '../lib/reviewScheduler';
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
  onDeleteCollection: (id: string) => void;
  onViewWords: (collectionId: string) => void;
  onOpenWord: (wordId: string) => void;
}

export function CollectionsPage({
  collections,
  words,
  onCreateCollection,
  onDeleteCollection,
  onViewWords,
  onOpenWord,
}: CollectionsPageProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim() === '') return;
    onCreateCollection(name.trim(), description.trim());
    setName('');
    setDescription('');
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
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Travel & Culture"
            className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
          />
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
          const isConfirming = confirmingDeleteId === collection.id;
          return (
            <section
              key={collection.id}
              aria-label={`Collection ${collection.name}`}
              className="flex flex-col rounded-2xl border border-border-subtle bg-surface p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="flex items-center gap-2 font-extrabold text-ink-primary">
                  <FolderOpen aria-hidden="true" className="size-5 shrink-0 text-lexora" />
                  {collection.name}
                </h2>
                {isConfirming ? (
                  <span className="flex shrink-0 items-center gap-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteCollection(collection.id);
                        setConfirmingDeleteId(null);
                      }}
                      className="text-lexora-error focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDeleteId(null)}
                      className="text-ink-secondary focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                    >
                      Keep
                    </button>
                  </span>
                ) : (
                  collections.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setConfirmingDeleteId(collection.id)}
                      aria-label={`Delete collection ${collection.name}`}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-lexora-error-soft hover:text-lexora-error focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  )
                )}
              </div>
              {collection.description ? (
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {collection.description}
                </p>
              ) : null}
              <p className="mt-3 text-sm font-bold text-ink-secondary">
                {wordsInCollection.length} {wordsInCollection.length === 1 ? 'word' : 'words'} ·{' '}
                {mastered} mastered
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

              <div className="mt-auto pt-4">
                <Button variant="secondary" onClick={() => onViewWords(collection.id)}>
                  View in My Vocabulary
                </Button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

import { createEntry, updateEntry, type Entry, type EntryDraft } from "@/lib/entries";

interface NewEntrySaverOptions {
  create: (input: Omit<EntryDraft, "is_favorite">) => Promise<Entry>;
  update: (id: string, patch: Partial<EntryDraft>) => Promise<Entry>;
  onSaved?: (entry: Entry) => void;
}

/**
 * Serializes autosaves so a quick change cannot insert a second entry while
 * the first insert is still in flight.
 */
export function createNewEntrySaver({ create, update, onSaved }: NewEntrySaverOptions) {
  let entryId: string | null = null;
  let queue: Promise<Entry | void> = Promise.resolve();

  function enqueue(draft: EntryDraft): Promise<Entry | void> {
    const save = queue.catch(() => undefined).then(async () => {
      if (!entryId && !draft.title.trim() && !draft.body.trim()) return;

      let saved: Entry;
      if (!entryId) {
        const created = await create({
          type: draft.type,
          title: draft.title.trim(),
          body: draft.body,
          mood: draft.mood,
          tags: draft.tags,
          is_draft: draft.is_draft,
        });
        entryId = created.id;
        saved = draft.is_favorite
          ? await update(created.id, { is_favorite: true })
          : created;
      } else {
        saved = await update(entryId, draft);
      }

      onSaved?.(saved);
      return saved;
    });

    queue = save;
    return save;
  }

  return {
    save: enqueue,
    finish: (draft: EntryDraft) => enqueue({ ...draft, is_draft: false }),
  };
}

export const defaultNewEntrySaverOptions = {
  create: createEntry,
  update: updateEntry,
};

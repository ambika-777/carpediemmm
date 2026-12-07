import type { Entry, EntryType } from "@/lib/entries";

export interface NewEntryDraft {
  type: EntryType;
  title: string;
  body: string;
  mood: string | null;
  tags: string[];
  is_favorite: boolean;
}

interface NewEntrySaverOptions {
  create: (input: Omit<NewEntryDraft, "is_favorite">) => Promise<Entry>;
  update: (id: string, patch: Partial<NewEntryDraft>) => Promise<Entry>;
  onSaved?: (entry: Entry) => void;
}

/**
 * Serializes autosaves so a quick change cannot insert a second entry while
 * the first insert is still in flight.
 */
export function createNewEntrySaver({ create, update, onSaved }: NewEntrySaverOptions) {
  let entryId: string | null = null;
  let queue: Promise<Entry | void> = Promise.resolve();

  return (draft: NewEntryDraft): Promise<Entry | void> => {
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
  };
}

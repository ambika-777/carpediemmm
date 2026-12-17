import { createEntry, updateEntry, type Entry, type EntryDraft } from "@/lib/entries";

const BACKOFF_MS = [1000, 3000, 10000, 30000];

interface NewEntrySaverOptions {
  create: (input: Omit<EntryDraft, "is_favorite">) => Promise<Entry>;
  update: (id: string, patch: Partial<EntryDraft>) => Promise<Entry>;
  onSaved?: (entry: Entry) => void;
  onFailed?: (error: unknown) => void;
}

/**
 * Serializes autosaves so a quick change cannot insert a second entry while
 * the first insert is still in flight. Failed saves are retried with
 * exponential backoff (1s, 3s, 10s, 30s) until they succeed.
 */
export function createNewEntrySaver({ create, update, onSaved, onFailed }: NewEntrySaverOptions) {
  let entryId: string | null = null;
  let queue: Promise<Entry | void> = Promise.resolve();
  let retries = 0;

  function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function attempt(draft: EntryDraft): Promise<Entry | void> {
    if (!entryId && !draft.title.trim() && !draft.body.trim()) return;

    let saved: Entry;
    if (!entryId) {
      const created = await create({
        type: draft.type,
        title: draft.title.trim(),
        body: draft.body,
        mood: draft.mood,
        poet: draft.poet ?? null,
        source: draft.source ?? null,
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

    retries = 0;
    onSaved?.(saved);
    return saved;
  }

  function enqueue(draft: EntryDraft): Promise<Entry | void> {
    const save = queue.catch(() => undefined).then(async () => {
      try {
        return await attempt(draft);
      } catch (err) {
        if (retries < BACKOFF_MS.length) {
          retries += 1;
          const delay = BACKOFF_MS[retries - 1];
          if (delay !== undefined) await sleep(delay);
          // Re-queue a retry of the same draft
          return enqueue(draft);
        }
        retries = 0;
        onFailed?.(err);
        throw err;
      }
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

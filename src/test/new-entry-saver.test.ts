import { describe, expect, it, vi } from "vitest";
import type { Entry, EntryDraft } from "@/lib/entries";
import { createNewEntrySaver } from "@/lib/new-entry-saver";

const baseDraft: EntryDraft = {
  type: "poem",
  title: "Night rain",
  body: "The window keeps the rain",
  mood: "calm",
  tags: [],
  is_favorite: false,
  is_draft: true,
  poet: null,
  source: null,
};

function makeEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "entry-1",
    user_id: "user-1",
    type: "poem",
    title: "Night rain",
    body: "The window keeps the rain",
    mood: "calm",
    tags: [],
    is_favorite: false,
    is_draft: true,
    poet: null,
    source: null,
    created_at: "2026-12-07T10:00:00.000Z",
    updated_at: "2026-12-07T10:00:00.000Z",
    ...overrides,
  };
}

describe("new entry autosave", () => {
  it("does not create an entry while the title and text are empty", async () => {
    const create = vi.fn(async () => makeEntry());
    const update = vi.fn(async () => makeEntry());
    const saver = createNewEntrySaver({ create, update });

    const blank = { ...baseDraft, title: "  ", body: "\n", mood: "hopeful" };
    await saver.save(blank);
    await saver.finish(blank);

    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("creates once and sends rapid mood, type, and tag changes to the same entry", async () => {
    let finishCreate: ((entry: Entry) => void) | undefined;
    const create = vi.fn(
      () =>
        new Promise<Entry>((resolve) => {
          finishCreate = resolve;
        }),
    );
    const update = vi.fn(async (id: string, patch: Partial<EntryDraft>) =>
      makeEntry({ id, ...patch }),
    );
    const saver = createNewEntrySaver({ create, update });

    const saves = [
      saver.save(baseDraft),
      saver.save({ ...baseDraft, mood: "hopeful" }),
      saver.save({ ...baseDraft, type: "journal" }),
      saver.save({ ...baseDraft, tags: ["night"] }),
    ];

    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    finishCreate?.(makeEntry());
    await Promise.all(saves);

    expect(create).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(3);
    expect(update.mock.calls.every(([id]) => id === "entry-1")).toBe(true);
    expect(update).toHaveBeenNthCalledWith(1, "entry-1", expect.objectContaining({ mood: "hopeful" }));
    expect(update).toHaveBeenNthCalledWith(2, "entry-1", expect.objectContaining({ type: "journal" }));
    expect(update).toHaveBeenNthCalledWith(3, "entry-1", expect.objectContaining({ tags: ["night"] }));
  });

  it("marks the same entry as finished when Done is pressed", async () => {
    const create = vi.fn(async () => makeEntry());
    const update = vi.fn(async (id: string, patch: Partial<EntryDraft>) =>
      makeEntry({ id, ...patch }),
    );
    const saver = createNewEntrySaver({ create, update });

    await saver.save(baseDraft);
    await saver.finish({ ...baseDraft, title: "Finished poem", is_draft: false });

    expect(create).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      "entry-1",
      expect.objectContaining({ title: "Finished poem", is_draft: false }),
    );
  });
});

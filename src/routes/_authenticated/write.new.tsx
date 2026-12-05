import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { createEntry, updateEntry, type EntryType } from "@/lib/entries";
import { EntryEditor } from "@/components/EntryEditor";

export const Route = createFileRoute("/_authenticated/write/new")({
  validateSearch: (search: Record<string, unknown>) => ({
    type:
      search["type"] === "poem"
        ? ("poem" as const)
        : search["type"] === "journal"
          ? ("journal" as const)
          : undefined,
    prompt: typeof search["prompt"] === "string" ? search["prompt"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "New piece — Quietleaf" },
      { name: "description", content: "Write a new poem or journal entry in Quietleaf." },
      { property: "og:title", content: "New piece — Quietleaf" },
      { property: "og:description", content: "Write a new poem or journal entry in Quietleaf." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewEntryPage,
});

function NewEntryPage() {
  const { type, prompt } = Route.useSearch();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const createdIdRef = useRef<string | null>(null);

  const initialType: EntryType = type ?? "poem";

  async function handleSave(draft: {
    type: EntryType;
    title: string;
    body: string;
    mood: string | null;
    tags: string[];
    is_favorite: boolean;
  }) {
    if (!createdIdRef.current) {
      const created = await createEntry({
        type: draft.type,
        title: draft.title,
        body: draft.body,
        mood: draft.mood,
        tags: draft.tags,
      });
      createdIdRef.current = created.id;
      if (draft.is_favorite) {
        await updateEntry(created.id, { is_favorite: true });
      }
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      navigate({ to: "/entry/$id", params: { id: created.id }, replace: true });
      return created;
    }
    const updated = await updateEntry(createdIdRef.current, draft);
    queryClient.invalidateQueries({ queryKey: ["entries"] });
    return updated;
  }

  return (
    <EntryEditor
      initial={{
        type: initialType,
        title: "",
        body: prompt ? `${prompt}\n\n` : "",
        mood: null,
        tags: [],
        is_favorite: false,
      }}
      onSave={handleSave}
    />
  );
}
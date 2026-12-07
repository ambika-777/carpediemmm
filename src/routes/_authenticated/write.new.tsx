import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createEntry, updateEntry, type EntryType } from "@/lib/entries";
import { createNewEntrySaver } from "@/lib/new-entry-saver";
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

  const initialType: EntryType = type ?? "poem";

  const [handleSave] = useState(() =>
    createNewEntrySaver({
      create: createEntry,
      update: updateEntry,
      onSaved: (entry) => {
        queryClient.setQueryData(["entries", entry.id], entry);
        queryClient.invalidateQueries({ queryKey: ["entries"] });
      },
    }),
  );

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
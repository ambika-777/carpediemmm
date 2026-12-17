import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MOODS, type EntryDraft, type EntryType } from "@/lib/entries";
import {
  createNewEntrySaver,
  defaultNewEntrySaverOptions,
} from "@/lib/new-entry-saver";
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
    mood: typeof search["mood"] === "string" ? search["mood"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "New piece — Lambent" },
      { name: "description", content: "Write a new poem or journal entry in Lambent." },
      { property: "og:title", content: "New piece — Lambent" },
      { property: "og:description", content: "Write a new poem or journal entry in Lambent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewEntryPage,
});

function validMood(value: string | undefined): string | null {
  return value && MOODS.some((mood) => mood.value === value) ? value : null;
}

function NewEntryPage() {
  const { type, prompt, mood } = Route.useSearch();
  const navigate = useNavigate();
  const [session, setSession] = useState(0);
  const [sessionMood, setSessionMood] = useState<string | null>(() => validMood(mood));
  const { user } = Route.useRouteContext();

  // Determine initial write type from user metadata
  const initialWriteType = user?.user_metadata?.["writes"];
  const initialType = initialWriteType === "journal" ? "journal" : initialWriteType === "both" ? "poem" : "poem";

  return (
    <NewEntrySession
      key={session}
      initialType={initialType}
      initialMood={sessionMood}
      {...(session === 0 && prompt !== undefined ? { prompt } : {})}
      onFinished={() => navigate({ to: "/", replace: true })}
      onStartNew={(nextMood) => {
        setSessionMood(nextMood);
        setSession((current) => current + 1);
      }}
    />
  );
}

function NewEntrySession({
  initialType,
  initialMood,
  prompt,
  onFinished,
  onStartNew,
}: {
  initialType: EntryType;
  initialMood: string | null;
  prompt?: string;
  onFinished: () => void;
  onStartNew: (nextMood: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const [saver] = useState(() =>
    createNewEntrySaver({
      ...defaultNewEntrySaverOptions,
      onSaved: (entry) => {
        queryClient.setQueryData(["entries", entry.id], entry);
        queryClient.invalidateQueries({ queryKey: ["entries"] });
      },
    }),
  );

  async function handleDone(draft: EntryDraft) {
    await saver.finish(draft);
    onFinished();
  }

  async function handleStartNew(draft: EntryDraft, nextMood: string | null) {
    await saver.save(draft);
    onStartNew(nextMood);
  }

  return (
    <EntryEditor
      initial={{
        type: initialType,
        title: "",
        body: prompt ? `${prompt}\n\n` : "",
        mood: initialMood,
        poet: null,
        source: null,
        tags: [],
        is_favorite: false,
        is_draft: true,
      }}
      onSave={saver.save}
      onDone={handleDone}
      onStartNewPoem={handleStartNew}
    />
  );
}

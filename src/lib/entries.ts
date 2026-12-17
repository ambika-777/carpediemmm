import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type EntryType = "poem" | "journal" | "reading";

export interface Entry {
  id: string;
  user_id: string;
  type: EntryType;
  title: string;
  body: string;
  mood: string | null;
  tags: string[];
  is_favorite: boolean;
  is_draft: boolean;
  poet: string | null;
  source: string | null;
  created_at: string;
  updated_at: string;
}

export interface EntryVersion {
  id: string;
  entry_id: string;
  user_id: string;
  title: string;
  body: string;
  created_at: string;
}

export type EntryDraft = Pick<
  Entry,
  "type" | "title" | "body" | "mood" | "tags" | "is_favorite" | "is_draft" | "poet" | "source"
>;

export const PRIMARY_MOODS = [
  { value: "happy", label: "Happy" },
  { value: "sad", label: "Sad" },
  { value: "melancholic", label: "Melancholic" },
] as const;

export const MORE_MOODS = [
  { value: "nostalgic", label: "Nostalgic" },
  { value: "hopeful", label: "Hopeful" },
  { value: "angry", label: "Angry" },
  { value: "lonely", label: "Lonely" },
] as const;

export const MOODS = [...PRIMARY_MOODS, ...MORE_MOODS] as const;

export function entriesToText(entries: Entry[]): string {
  return entries
    .map((e) => {
      const typeLabel =
        e.type === "reading"
          ? "Reading"
          : e.type === "poem"
            ? "Poem"
            : "Journal";
      return [
        e.title || "Untitled",
        `${typeLabel} · ${formatEntryDate(e.created_at)}${e.mood ? ` · ${e.mood}` : ""}`,
        e.tags.length ? e.tags.map((t) => `#${t}`).join(" ") : "",
        e.poet && e.source ? `Poet: ${e.poet}\nSource: ${e.source}` : "",
        "",
        e.body,
      ]
        .filter((line, i) => i !== 2 || line)
        .join("\n");
    })
    .join("\n\n────────────\n\n");
}

export const WRITING_PROMPTS = [
  "Write about a sound you only hear late at night.",
  "Describe a book you wish you could read again for the first time.",
  "What is something small that made today feel softer?",
  "Write a short poem using the light outside your window right now.",
  "A letter to yourself five years from today.",
  "What colour does this week feel like, and why?",
  "Write about a place you've only ever visited in a story.",
  "Three things you want to remember about being eighteen.",
  "Start a poem with the line: 'I kept the quiet in my pocket…'",
  "What has been sitting unspoken at the back of your mind?",
] as const;

export function getDailyPrompt(offset = 0): string {
  const now = new Date();
  const daySeed = now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate();
  const idx = (((daySeed + offset) % WRITING_PROMPTS.length) + WRITING_PROMPTS.length) % WRITING_PROMPTS.length;
  return WRITING_PROMPTS[idx] ?? WRITING_PROMPTS[0];
}

export const entriesQueryOptions = queryOptions({
  queryKey: ["entries"],
  queryFn: async (): Promise<Entry[]> => {
    const { data, error } = await supabase
      .from("entries")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Entry[];
  },
});

export function entryQueryOptions(id: string) {
  return queryOptions({
    queryKey: ["entries", id],
    queryFn: async (): Promise<Entry | null> => {
      const { data, error } = await supabase
        .from("entries")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return (data as Entry | null) ?? null;
    },
  });
}

export async function createEntry(input: Omit<EntryDraft, "is_favorite">): Promise<Entry> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Please sign in to save your writing.");

  const { data, error } = await supabase
    .from("entries")
    .insert({
      user_id: user.id,
      type: input.type,
      title: input.title,
      body: input.body,
      mood: input.mood,
      poet: input.poet,
      source: input.source,
      tags: input.tags,
      is_draft: input.is_draft,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as Entry;
}

export async function updateEntry(
  id: string,
  patch: Partial<EntryDraft>,
): Promise<Entry> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Please sign in to save your writing.");

  const { data: current } = await supabase
    .from("entries")
    .select("title, body")
    .eq("id", id)
    .maybeSingle();

  const { data: lastVersion } = await supabase
    .from("entry_versions")
    .select("created_at")
    .eq("entry_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  const shouldSaveVersion =
    current &&
    (patch.title !== undefined || patch.body !== undefined) &&
    (!lastVersion || new Date(lastVersion.created_at) < fiveMinutesAgo);

  if (shouldSaveVersion) {
    await supabase.from("entry_versions").insert({
      entry_id: id,
      user_id: user.id,
      title: current.title,
      body: current.body,
    });
  }

  const { data, error } = await supabase
    .from("entries")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Entry;
}

export async function deleteEntry(id: string): Promise<void> {
  const { error } = await supabase.from("entries").delete().eq("id", id);
  if (error) throw error;
}

export async function saveEntryVersion(
  entryId: string,
  userId: string,
  title: string,
  body: string,
): Promise<EntryVersion> {
  const { data, error } = await supabase
    .from("entry_versions")
    .insert({
      entry_id: entryId,
      user_id: userId,
      title,
      body,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as EntryVersion;
}

export async function getEntryVersions(entryId: string): Promise<EntryVersion[]> {
  const { data, error } = await supabase
    .from("entry_versions")
    .select("*")
    .eq("entry_id", entryId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as EntryVersion[];
}

export async function restoreEntryVersionFromFields(
  entryId: string,
  title: string,
  body: string,
): Promise<Entry> {
  const { data, error } = await supabase
    .from("entries")
    .update({ title, body })
    .eq("id", entryId)
    .select("*")
    .single();
  if (error) throw error;
  return data as Entry;
}

export function formatEntryDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatMonthGroup(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}
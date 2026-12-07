import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, Feather, LogOut, PenLine, RefreshCw, Search, Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  entriesQueryOptions,
  entriesToText,
  MOODS,
  formatEntryDate,
  formatMonthGroup,
  getDailyPrompt,
  updateEntry,
  type Entry,
} from "@/lib/entries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type FilterTab = "all" | "poem" | "journal" | "favorites";

export const Route = createFileRoute("/_authenticated/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(entriesQueryOptions),
  head: () => ({
    meta: [
      { title: "Your Notebook — Quietleaf" },
      { name: "description", content: "Your private library of poems and journal entries." },
      { property: "og:title", content: "Your Notebook — Quietleaf" },
      {
        property: "og:description",
        content: "Your private library of poems and journal entries.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-center">
      <div className="max-w-sm">
        <h1 className="text-2xl font-medium text-foreground">Couldn't open your notebook</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Please try refreshing the page."}
        </p>
      </div>
    </div>
  ),
  notFoundComponent: () => <div className="p-8 text-center text-sm text-muted-foreground">Notebook not found.</div>,
  component: LibraryPage,
});

function LibraryPage() {
  const { user } = Route.useRouteContext();
  const { data: entries } = useSuspenseQuery(entriesQueryOptions);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [tab, setTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [moodFilter, setMoodFilter] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [promptOffset, setPromptOffset] = useState(0);

  const dailyPrompt = getDailyPrompt(promptOffset);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      for (const t of e.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (tab === "poem" && e.type !== "poem") return false;
      if (tab === "journal" && e.type !== "journal") return false;
      if (tab === "favorites" && !e.is_favorite) return false;
      if (moodFilter && e.mood !== moodFilter) return false;
      if (activeTag && !e.tags.includes(activeTag)) return false;
      if (q) {
        const hay = `${e.title} ${e.body}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, tab, search, activeTag, moodFilter]);

  const journalGroups = useMemo(() => {
    const groups = new Map<string, Entry[]>();
    for (const entry of filtered) {
      const key = formatMonthGroup(entry.created_at);
      const list = groups.get(key) ?? [];
      list.push(entry);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  const favMutation = useMutation({
    mutationFn: ({ id, is_favorite }: { id: string; is_favorite: boolean }) =>
      updateEntry(id, { is_favorite }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["entries"] });
    },
    onError: () => toast.error("Could not update favourite."),
  });

  function handleExport() {
    if (entries.length === 0) {
      toast.error("Nothing to export yet.");
      return;
    }
    const blob = new Blob([entriesToText(entries)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quietleaf-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { redirect: undefined }, replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-5">
          <Link to="/" className="flex items-center gap-2.5 text-foreground">
            <Feather className="h-5 w-5 text-primary" />
            <span className="font-serif text-2xl font-medium tracking-tight">Quietleaf</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">{user.email}</span>
            <Button type="button" variant="ghost" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export all</span>
            </Button>
            <Button asChild size="sm">
              <Link to="/write/new" search={{ type: undefined, prompt: undefined }}>
                <PenLine className="h-4 w-4" />
                New piece
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-10">
        {/* Daily writing prompt */}
        <section className="mb-10 rounded-lg border border-border/80 bg-card px-6 py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Today's prompt</p>
              <p className="mt-2 font-serif text-2xl italic text-foreground">{dailyPrompt}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Another prompt"
                onClick={() => setPromptOffset((n) => n + 1)}
              >
                <RefreshCw className="h-4 w-4 text-muted-foreground" />
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link to="/write/new" search={{ type: "journal", prompt: dailyPrompt }}>
                  Write from this
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Filters & search */}
        <section className="mb-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "poem", label: "Poems" },
                  { id: "journal", label: "Journal" },
                  { id: "favorites", label: "Favourites" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={
                    tab === item.id
                      ? "rounded-full bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground"
                      : "rounded-full bg-secondary px-3.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search titles and text…"
                className="pl-8 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">Mood:</span>
            {[{ value: null, label: "Any" }, ...MOODS].map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => setMoodFilter(m.value)}
                className={
                  moodFilter === m.value
                    ? "rounded-full border border-primary/40 bg-accent px-2.5 py-0.5 text-xs font-medium text-foreground"
                    : "rounded-full border border-transparent px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                }
              >
                {m.label}
              </button>
            ))}
          </div>

          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeTag && (
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear tag
                </button>
              )}
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                  className={
                    activeTag === tag
                      ? "rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-foreground"
                      : "rounded-full bg-secondary/70 px-2.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                  }
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Entries */}
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-16 text-center">
            <p className="font-serif text-2xl text-foreground">
              {entries.length === 0 ? "Your notebook is waiting." : "No matching pages."}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {entries.length === 0
                ? "Start a poem or a quiet journal entry whenever you're ready."
                : "Try clearing your search or switching tabs."}
            </p>
            {entries.length === 0 && (
              <div className="mt-6 flex justify-center gap-2">
                <Button asChild>
                  <Link to="/write/new" search={{ type: "poem", prompt: undefined }}>
                    Write a poem
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link to="/write/new" search={{ type: "journal", prompt: undefined }}>
                    New journal entry
                  </Link>
                </Button>
              </div>
            )}
          </div>
        ) : tab === "journal" ? (
          <div className="space-y-10">
            {journalGroups.map(([month, items]) => (
              <section key={month}>
                <h2 className="mb-4 border-b border-border/70 pb-2 text-2xl font-medium text-foreground">
                  {month}
                </h2>
                <div className="space-y-4">
                  {items.map((entry) => (
                    <EntryCard
                      key={entry.id}
                      entry={entry}
                      onToggleFavorite={() =>
                        favMutation.mutate({ id: entry.id, is_favorite: !entry.is_favorite })
                      }
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtered.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                onToggleFavorite={() =>
                  favMutation.mutate({ id: entry.id, is_favorite: !entry.is_favorite })
                }
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function EntryCard({
  entry,
  onToggleFavorite,
}: {
  entry: Entry;
  onToggleFavorite: () => void;
}) {
  const preview =
    entry.type === "poem"
      ? entry.body.split("\n").slice(0, 2).join("\n")
      : entry.body.slice(0, 180) + (entry.body.length > 180 ? "…" : "");

  return (
    <article className="group flex flex-col justify-between rounded-lg border border-border/80 bg-card p-5 transition-colors hover:border-primary/40">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
            {entry.type === "poem" ? "Poem" : "Journal"} · {formatEntryDate(entry.created_at)}
          </span>
          <button
            type="button"
            aria-label={entry.is_favorite ? "Remove from favourites" : "Add to favourites"}
            onClick={onToggleFavorite}
            className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <Star
              className={entry.is_favorite ? "h-4 w-4 fill-star text-star" : "h-4 w-4"}
            />
          </button>
        </div>

        <Link to="/entry/$id" params={{ id: entry.id }} className="mt-2 block">
          <h3 className="text-2xl font-medium text-foreground group-hover:text-primary">
            {entry.title || (entry.type === "poem" ? "Untitled poem" : "Untitled entry")}
          </h3>
          {preview && (
            <p
              className={`mt-2.5 text-sm text-muted-foreground ${
                entry.type === "poem" ? "poem-text line-clamp-2" : "journal-text line-clamp-3"
              }`}
            >
              {preview}
            </p>
          )}
        </Link>
      </div>

      {(entry.mood || entry.tags.length > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 pt-2">
          {entry.mood && (
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] capitalize text-accent-foreground">
              {entry.mood}
            </span>
          )}
          {entry.tags.map((t) => (
            <span key={t} className="text-[11px] text-muted-foreground">
              #{t}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
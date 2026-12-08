import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Download,
  Feather,
  LogOut,
  PenLine,
  RefreshCw,
  Search,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  MORE_MOODS,
  PRIMARY_MOODS,
  entriesQueryOptions,
  entriesToText,
  formatEntryDate,
  formatMonthGroup,
  getDailyPrompt,
  type Entry,
} from "@/lib/entries";
import { getDailyQuietLine, getWeeklyRememberedPoem } from "@/lib/home";
import { EntryCard } from "@/components/EntryCard";
import { PageStylePicker } from "@/components/PageStylePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type FilterTab = "all" | "poem" | "journal" | "favorites";

export const Route = createFileRoute("/_authenticated/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(entriesQueryOptions),
  head: () => ({
    meta: [
      { title: "Home — Quietleaf" },
      { name: "description", content: "Your private home for poems, journal entries, and drafts." },
      { property: "og:title", content: "Home — Quietleaf" },
      {
        property: "og:description",
        content: "Your private home for poems, journal entries, and drafts.",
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
  notFoundComponent: () => (
    <div className="p-8 text-center text-sm text-muted-foreground">Notebook not found.</div>
  ),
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
  const [showMoreMoods, setShowMoreMoods] = useState(false);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [promptOffset, setPromptOffset] = useState(0);

  const dailyPrompt = getDailyPrompt(promptOffset);
  const quietLine = getDailyQuietLine();
  const rememberedPoem = useMemo(() => getWeeklyRememberedPoem(entries), [entries]);
  const drafts = useMemo(() => entries.filter((entry) => entry.is_draft), [entries]);
  const finishedEntries = useMemo(() => entries.filter((entry) => !entry.is_draft), [entries]);
  const poemCount = finishedEntries.filter((entry) => entry.type === "poem").length;
  const journalCount = finishedEntries.filter((entry) => entry.type === "journal").length;

  const metadataName = user.user_metadata["full_name"] ?? user.user_metadata["name"];
  const username =
    typeof metadataName === "string" && metadataName.trim()
      ? metadataName.trim()
      : (user.email?.split("@")[0] ?? "writer");

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    for (const entry of finishedEntries) {
      for (const tag of entry.tags) tags.add(tag);
    }
    return Array.from(tags).sort();
  }, [finishedEntries]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return finishedEntries.filter((entry) => {
      if (tab === "poem" && entry.type !== "poem") return false;
      if (tab === "journal" && entry.type !== "journal") return false;
      if (tab === "favorites" && !entry.is_favorite) return false;
      if (moodFilter && entry.mood !== moodFilter) return false;
      if (activeTag && !entry.tags.includes(activeTag)) return false;
      if (query) {
        const haystack = `${entry.title} ${entry.body}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [finishedEntries, tab, search, activeTag, moodFilter]);

  const journalGroups = useMemo(() => {
    const groups = new Map<string, Entry[]>();
    for (const entry of filtered) {
      const key = formatMonthGroup(entry.created_at);
      groups.set(key, [...(groups.get(key) ?? []), entry]);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  function handleExport() {
    if (entries.length === 0) {
      return;
    }
    const blob = new Blob([entriesToText(entries)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `quietleaf-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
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
              <Link to="/write/new" search={{ type: undefined, prompt: undefined, mood: undefined }}>
                <PenLine className="h-4 w-4" />
                <span className="hidden sm:inline">New piece</span>
              </Link>
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Sign out" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-10 sm:py-14">
        <section>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Your quiet corner</p>
          <h1 className="mt-3 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
            Hello, {username}
          </h1>
          <p className="mt-3 font-reading text-base italic text-muted-foreground">{quietLine}</p>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-2" aria-label="Writing collections">
          <Link
            to="/poems"
            className="group rounded-xl border border-border/80 bg-card p-6 transition-colors hover:border-primary/50 sm:p-7"
          >
            <Feather className="h-6 w-6 text-primary" />
            <div className="mt-8 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-medium text-foreground group-hover:text-primary">Poem</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {poemCount} {poemCount === 1 ? "finished poem" : "finished poems"}
                </p>
              </div>
              <span className="text-sm text-primary">Open →</span>
            </div>
          </Link>
          <Link
            to="/journal"
            className="group rounded-xl border border-border/80 bg-card p-6 transition-colors hover:border-primary/50 sm:p-7"
          >
            <BookOpen className="h-6 w-6 text-primary" />
            <div className="mt-8 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-medium text-foreground group-hover:text-primary">Journal</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {journalCount} {journalCount === 1 ? "finished entry" : "finished entries"}
                </p>
              </div>
              <span className="text-sm text-primary">Open →</span>
            </div>
          </Link>
        </section>

        <div className="mt-6 grid gap-4 md:grid-cols-[1.35fr_1fr]">
          <section className="rounded-lg border border-border/80 bg-card px-6 py-5">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Remember</p>
            {rememberedPoem ? (
              <Link to="/entry/$id" params={{ id: rememberedPoem.id }} className="mt-3 block">
                <h2 className="text-2xl font-medium text-foreground hover:text-primary">
                  {rememberedPoem.title || "Untitled poem"}
                </h2>
                <p className="poem-text mt-2 line-clamp-2 text-sm text-muted-foreground">
                  {rememberedPoem.body.split("\n").slice(0, 2).join("\n")}
                </p>
                <p className="mt-3 text-xs text-primary">
                  you wrote this on {formatEntryDate(rememberedPoem.created_at)}
                </p>
              </Link>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                A poem from seven or more days ago will return here each week.
              </p>
            )}
          </section>

          <section className="flex items-center rounded-lg border border-border/80 bg-card px-6 py-5">
            <PageStylePicker />
          </section>
        </div>

        <section className="mt-6 rounded-lg border border-border/80 bg-card px-6 py-5">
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
                onClick={() => setPromptOffset((offset) => offset + 1)}
              >
                <RefreshCw className="h-4 w-4 text-muted-foreground" />
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link to="/write/new" search={{ type: "journal", prompt: dailyPrompt, mood: undefined }}>
                  Write from this
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {drafts.length > 0 && (
          <section className="mt-12" aria-labelledby="drafts-title">
            <div className="mb-4 flex items-end justify-between gap-4 border-b border-border/70 pb-3">
              <div>
                <h2 id="drafts-title" className="text-2xl font-medium text-foreground">
                  Drafts
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">Unfinished pieces, kept on their own shelf.</p>
              </div>
              <span className="text-xs text-muted-foreground">{drafts.length}</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {drafts.map((entry) => (
                <EntryCard key={entry.id} entry={entry} />
              ))}
            </div>
          </section>
        )}

        <section className="mb-8 mt-12 space-y-4">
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
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search titles and text…"
                className="pl-8 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">Mood:</span>
            <button
              type="button"
              onClick={() => setMoodFilter(null)}
              className={
                moodFilter === null
                  ? "rounded-full border border-primary/40 bg-accent px-2.5 py-0.5 text-xs font-medium text-foreground"
                  : "rounded-full border border-transparent px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
              }
            >
              Any
            </button>
            {PRIMARY_MOODS.map((mood) => (
              <MoodFilterButton
                key={mood.value}
                label={mood.label}
                selected={moodFilter === mood.value}
                onClick={() => setMoodFilter(mood.value)}
              />
            ))}
            <button
              type="button"
              aria-label={showMoreMoods ? "Fewer mood filters" : "More mood filters"}
              aria-expanded={showMoreMoods}
              onClick={() => setShowMoreMoods((open) => !open)}
              className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${showMoreMoods ? "rotate-180" : ""}`} />
            </button>
            {showMoreMoods &&
              MORE_MOODS.map((mood) => (
                <MoodFilterButton
                  key={mood.value}
                  label={mood.label}
                  selected={moodFilter === mood.value}
                  onClick={() => setMoodFilter(mood.value)}
                />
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

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-16 text-center">
            <p className="font-serif text-2xl text-foreground">
              {finishedEntries.length === 0 ? "Your finished pages will live here." : "No matching pages."}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {finishedEntries.length === 0
                ? "Press Done when a piece is ready to join your library."
                : "Try clearing your search or switching filters."}
            </p>
          </div>
        ) : tab === "journal" ? (
          <div className="space-y-10">
            {journalGroups.map(([month, items]) => (
              <section key={month}>
                <h2 className="mb-4 border-b border-border/70 pb-2 text-2xl font-medium text-foreground">
                  {month}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {items.map((entry) => (
                    <EntryCard key={entry.id} entry={entry} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtered.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function MoodFilterButton({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={
        selected
          ? "rounded-full border border-primary/40 bg-accent px-2.5 py-0.5 text-xs font-medium text-foreground"
          : "rounded-full border border-transparent px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
      }
    >
      {label}
    </button>
  );
}

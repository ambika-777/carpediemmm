import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Download,
  Feather,
  Import,
  LogOut,
  PenLine,
  RefreshCw,
  Search,
  Settings,
  Sprout,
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
import { MobileNav } from "@/components/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type FilterTab = "all" | "poem" | "journal" | "favorites" | "drafts";

export const Route = createFileRoute("/_authenticated/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(entriesQueryOptions),
  head: () => ({
    meta: [
      { title: "Home — Lambent" },
      { name: "description", content: "Your private home for poems, journal entries, and drafts." },
      { property: "og:title", content: "Home — Lambent" },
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
  const allEntries = useMemo(() => entries, [entries]);
  const poemCount = allEntries.filter((entry) => entry.type === "poem").length;
  const journalCount = allEntries.filter((entry) => entry.type === "journal").length;
  const readingEntries = entries.filter(
    (entry) => entry.type === "reading" && !entry.is_draft,
  );

  const metadataName = user.user_metadata["display_name"] ?? user.user_metadata["full_name"] ?? user.user_metadata["name"];
  const username =
    typeof metadataName === "string" && metadataName.trim()
      ? metadataName.trim()
      : (user.email?.split("@")[0] ?? "writer");

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    for (const entry of allEntries) {
      for (const tag of entry.tags) tags.add(tag);
    }
    return Array.from(tags).sort();
  }, [allEntries]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const queryWords = query
      .replace(/[^\w\s]/g, "")
      .split(/\s+/)
      .filter(Boolean);

    const scoredEntries = allEntries
      .map((entry) => {
        if (tab === "poem" && entry.type !== "poem") return { entry, score: -1 };
        if (tab === "journal" && entry.type !== "journal") return { entry, score: -1 };
        if (tab === "favorites" && !entry.is_favorite) return { entry, score: -1 };
        if (tab === "drafts" && !entry.is_draft) return { entry, score: -1 };
        if (moodFilter && entry.mood !== moodFilter) return { entry, score: -1 };
        if (activeTag && !entry.tags.includes(activeTag)) return { entry, score: -1 };

        if (queryWords.length === 0) return { entry, score: 0 };

        const title = entry.title.toLowerCase().replace(/[^\w\s]/g, "");
        const body = entry.body.toLowerCase().replace(/[^\w\s]/g, "");
        const content = `${title} ${body}`;

        let score = 0;
        let allMatched = true;

        for (const word of queryWords) {
          if (content.includes(word)) {
            score += 1;
            if (title.includes(word)) score += 1;
          } else {
            allMatched = false;
            break;
          }
        }

        return allMatched ? { entry, score } : { entry, score: -1 };
      })
      .filter((item) => item.score >= 0);

    return scoredEntries
      .sort((a, b) => b.score - a.score)
      .map((item) => item.entry);
  }, [allEntries, tab, search, activeTag, moodFilter]);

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
    anchor.download = `lambent-${new Date().toISOString().slice(0, 10)}.txt`;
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
          <Link to="/" className="min-w-0 flex items-center gap-2.5 text-foreground">
            <Feather className="h-5 w-5 text-primary" />
            <span className="truncate font-serif text-2xl font-medium tracking-tight">Lambent</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* On phone, "New piece" shows next to the logo */}
            <Button asChild size="sm" className="px-2 sm:hidden">
              <Link to="/write/new" search={{ type: undefined, prompt: undefined, mood: undefined }}>
                <PenLine className="h-4 w-4" />
                <span className="inline">New piece</span>
              </Link>
            </Button>

            <span className="hidden lg:inline text-xs text-muted-foreground">{user.email}</span>
            {/* Header icon row becomes hidden sm:flex on larger screens */}
            <div className="hidden sm:flex items-center gap-2">
              <Button asChild size="sm" className="px-2">
                <Link to="/settings">
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </Link>
              </Button>
              <Button asChild size="sm" className="px-2">
                <Link to="/import">
                  <Import className="h-4 w-4" />
                  <span>Import</span>
                </Link>
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Sign out" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 text-muted-foreground" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 pb-20 sm:pb-0 sm:py-14">
        <section>
          <p className="text-xs uppercase text-muted-foreground">Your space</p>
          <h1 className="mt-3 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
            Hello, {username}
          </h1>
          <p className="mt-3 font-reading text-base italic text-muted-foreground">{quietLine}</p>
        </section>

        <section className="grid grid-cols-2 gap-3 sm:mt-10 sm:grid-cols-4" aria-label="Writing collections">
          <Link
            to="/poems"
            className="group rounded-xl border border-border/80 bg-card px-3 py-5 transition-colors hover:border-primary/50 sm:p-7 flex flex-col items-center gap-3"
          >
            <Feather className="h-6 w-6 text-primary" />
            <div className="mt-1 text-center">
              <h2 className="text-xl sm:text-3xl font-medium text-foreground group-hover:text-primary">Poem</h2>
              <p className="text-xs text-muted-foreground">
                {poemCount} {poemCount === 1 ? "finished poem" : "finished poems"}
              </p>
            </div>
          </Link>
          <Link
            to="/journal"
            className="group rounded-xl border border-border/80 bg-card px-3 py-5 transition-colors hover:border-primary/50 sm:p-7 flex flex-col items-center gap-3"
          >
            <BookOpen className="h-6 w-6 text-primary" />
            <div className="mt-1 text-center">
              <h2 className="text-xl sm:text-3xl font-medium text-foreground group-hover:text-primary">Journal</h2>
              <p className="text-xs text-muted-foreground">
                {journalCount} {journalCount === 1 ? "finished entry" : "finished entries"}
              </p>
            </div>
          </Link>
          <Link
            to="/"
            onClick={() => setTab("drafts")}
            className="group rounded-xl border border-border/80 bg-card px-3 py-5 transition-colors hover:border-primary/50 sm:p-7 flex flex-col items-center gap-3"
          >
            <Sprout className="h-6 w-6 text-primary" />
            <div className="mt-1 text-center">
              <h2 className="text-xl sm:text-3xl font-medium text-foreground group-hover:text-primary">Drafts</h2>
              <p className="text-xs text-muted-foreground">
                {drafts.length} {drafts.length === 1 ? "draft" : "drafts"}
              </p>
            </div>
          </Link>
          <Link
            to="/read"
            className="group rounded-xl border border-border/80 bg-card px-3 py-5 transition-colors hover:border-primary/50 sm:p-7 flex flex-col items-center gap-3"
          >
            <BookOpen className="h-6 w-6 text-primary" />
            <div className="mt-1 text-center">
              <h2 className="text-xl sm:text-3xl font-medium text-foreground group-hover:text-primary">Read</h2>
              <p className="text-xs text-muted-foreground">
                {readingEntries.length} {readingEntries.length === 1 ? "reading" : "readings"}
              </p>
            </div>
          </Link>
        </section>

                <section className="mt-6 rounded-lg border border-border/80 bg-card px-6 py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-xs uppercase text-muted-foreground">Today's prompt</p>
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

        <section className="mb-8 mt-12 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="-mx-5 overflow-x-auto px-5 pb-1 no-scrollbar">
              <div className="flex items-center gap-1.5 sm:flex-wrap">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "poem", label: "Poems" },
                    { id: "journal", label: "Journal" },
                    { id: "favorites", label: "Favourites" },
                    { id: "drafts", label: "Drafts" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium"
                      + (tab === item.id
                        ? " bg-primary text-primary-foreground"
                        : " bg-secondary text-muted-foreground hover:text-foreground")
                    }
                  >
                    {item.label}
                  </button>
                ))}
              </div>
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

          <div className="-mx-5 overflow-x-auto px-5 pb-1 no-scrollbar">
            <div className="flex items-center gap-1.5 sm:flex-wrap">
              <span className="shrink-0 mr-1 text-xs text-muted-foreground">Mood:</span>
              <button
                type="button"
                onClick={() => setMoodFilter(null)}
                className="shrink-0 rounded-full border border-primary/40 bg-accent px-2.5 py-0.5 text-xs font-medium text-foreground"
                aria-pressed={moodFilter === null}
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
            </div>
          </div>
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
              {allEntries.length === 0 ? "Your finished pages will live here." : "No matching pages."}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {allEntries.length === 0
                ? "Press Done when a piece is ready to join your library."
                : "Try clearing the search or switching filters."}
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
      <MobileNav />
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
          ? "shrink-0 rounded-full border border-primary/40 bg-accent px-2.5 py-0.5 text-xs font-medium text-foreground"
          : "shrink-0 rounded-full border border-transparent px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
      }
    >
      {label}
    </button>
  );
}

import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, Feather, PenLine } from "lucide-react";
import { entriesQueryOptions, formatMonthGroup, type EntryType } from "@/lib/entries";
import { EntryCard } from "@/components/EntryCard";
import { Button } from "@/components/ui/button";
import { MobileNav } from "@/components/MobileNav";

export function EntryCollectionPage({ type }: { type: "poem" | "journal" }) {
  const { data: entries } = useSuspenseQuery(entriesQueryOptions);
  const matching = entries.filter((entry) => entry.type === type && !entry.is_draft);
  const isPoem = type === "poem";
  const title = isPoem ? "Poems" : "Journal";
  const Icon = isPoem ? Feather : BookOpen;

  const groups = new Map<string, typeof matching>();
  if (!isPoem) {
    for (const entry of matching) {
      const month = formatMonthGroup(entry.created_at);
      groups.set(month, [...(groups.get(month) ?? []), entry]);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </Link>
          <Button asChild size="sm">
            <Link to="/write/new" search={{ type, prompt: undefined, mood: undefined }}>
              <PenLine className="h-4 w-4" />
              {isPoem ? "New poem" : "New journal entry"}
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 pb-20 sm:pb-0 sm:py-14 pb-20 sm:pb-0">
        <Icon className="h-6 w-6 text-primary" />
        <h1 className="mt-4 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {matching.length} {matching.length === 1 ? "finished piece" : "finished pieces"}
        </p>

        {matching.length === 0 ? (
          <div className="mt-10 rounded-lg border border-dashed border-border py-16 text-center">
            <p className="font-serif text-2xl text-foreground">A fresh page is waiting.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Finished {isPoem ? "poems" : "journal entries"} will live here.
            </p>
          </div>
        ) : isPoem ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {matching.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        ) : (
          <div className="mt-10 space-y-10">
            {Array.from(groups.entries()).map(([month, items]) => (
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
        )}
      </main>
      <MobileNav />
    </div>
  );
}

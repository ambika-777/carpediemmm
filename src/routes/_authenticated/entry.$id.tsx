import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Pencil, Star } from "lucide-react";
import { toast } from "sonner";
import {
  deleteEntry,
  entryQueryOptions,
  formatEntryDate,
  updateEntry,
  type EntryDraft,
} from "@/lib/entries";
import { EntryEditor } from "@/components/EntryEditor";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/entry/$id")({
  loader: async ({ context, params }) => {
    const entry = await context.queryClient.ensureQueryData(entryQueryOptions(params.id));
    if (!entry) throw notFound();
    return entry;
  },
  head: ({ loaderData }) => {
    const title = loaderData?.title ? `${loaderData.title} — Lambent` : "Notebook page — Lambent";
    return {
      meta: [
        { title },
        { name: "description", content: "A private poem or journal entry in Lambent." },
        { property: "og:title", content: title },
        { property: "og:description", content: "A private poem or journal entry in Lambent." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  errorComponent: ({ error }) => (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-center">
      <div>
        <h1 className="text-2xl font-medium text-foreground">Couldn't open this page</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Something went wrong."}
        </p>
        <Button asChild variant="secondary" className="mt-5">
          <Link to="/">Back to library</Link>
        </Button>
      </div>
    </div>
  ),
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-center">
      <div>
        <h1 className="text-3xl font-medium text-foreground">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This piece may have been deleted.
        </p>
        <Button asChild variant="secondary" className="mt-5">
          <Link to="/">Back to library</Link>
        </Button>
      </div>
    </div>
  ),
  component: EntryDetailPage,
});

function EntryDetailPage() {
  const { id } = Route.useParams();
  const { data: entry } = useSuspenseQuery(entryQueryOptions(id));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  if (!entry) return null;

  async function handleSave(draft: Parameters<typeof updateEntry>[1]) {
    const updated = await updateEntry(id, draft);
    queryClient.setQueryData(["entries", id], updated);
    queryClient.invalidateQueries({ queryKey: ["entries"] });
    return updated;
  }

  async function handleDone(draft: EntryDraft) {
    await handleSave({ ...draft, is_draft: false });
    navigate({ to: "/", replace: true });
  }

  async function handleStartNew(draft: EntryDraft, nextMood: string | null) {
    await handleSave(draft);
    navigate({
      to: "/write/new",
      search: { type: "poem", prompt: undefined, mood: nextMood ?? undefined },
    });
  }

  async function handleDelete() {
    try {
      await deleteEntry(id);
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      toast.success("Entry deleted.");
      navigate({ to: "/", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete entry.");
    }
  }

  if (editing) {
    return (
      <EntryEditor
        initial={{
          id: entry.id,
          type: entry.type,
          title: entry.title,
          body: entry.body,
          mood: entry.mood,
          tags: entry.tags,
          is_favorite: entry.is_favorite,
          is_draft: entry.is_draft,
          created_at: entry.created_at,
        }}
        onSave={handleSave}
        onDone={handleDone}
        onStartNewPoem={handleStartNew}
        onDelete={handleDelete}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Library
          </Link>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={entry.is_favorite ? "Remove from favourites" : "Add to favourites"}
              onClick={() => handleSave({ is_favorite: !entry.is_favorite })}
            >
              <Star
                className={
                  entry.is_favorite ? "h-4 w-4 fill-star text-star" : "h-4 w-4 text-muted-foreground"
                }
              />
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
          </div>
        </div>
      </header>

      <article className="mx-auto max-w-2xl px-5 py-14 sm:py-20">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {entry.type === "poem" ? "Poem" : "Journal"} · {formatEntryDate(entry.created_at)}
          {entry.updated_at !== entry.created_at && ` · edited ${formatEntryDate(entry.updated_at)}`}
          {entry.mood ? ` · ${entry.mood}` : ""}
        </p>

        <h1 className="mt-4 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
          {entry.title || (entry.type === "poem" ? "Untitled poem" : "Untitled entry")}
        </h1>

        <div
          className={`mt-10 text-base text-foreground/90 sm:text-lg ${
            entry.type === "poem" ? "poem-text" : "journal-text"
          }`}
        >
          {entry.body || <span className="italic text-muted-foreground">Empty page.</span>}
        </div>

        {entry.tags.length > 0 && (
          <div className="mt-12 flex flex-wrap gap-2 border-t border-border/70 pt-5">
            {entry.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
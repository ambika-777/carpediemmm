import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Pencil, Star } from "lucide-react";
import { toast } from "sonner";
import {
  deleteEntry,
  entryQueryOptions,
  formatEntryDate,
  getEntryVersions,
  restoreEntryVersionFromFields,
  type EntryDraft,
  type EntryVersion,
  updateEntry,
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
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<EntryVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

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

  async function loadVersions() {
    setLoadingVersions(true);
    try {
      const list = await getEntryVersions(id);
      setVersions(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load previous versions.");
    } finally {
      setLoadingVersions(false);
    }
  }

  async function restoreVersion(version: EntryVersion) {
    setRestoring(version.id);
    try {
      const updated = await restoreEntryVersionFromFields(version.entry_id, version.title, version.body);
      queryClient.setQueryData(["entries", id], updated);
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      toast.success("Restored previous version.");
      setVersionsOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore that version.");
    } finally {
      setRestoring(null);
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
          poet: entry.poet,
          source: entry.source,
          tags: entry.tags,
          is_favorite: entry.is_favorite,
          is_draft: entry.is_draft,
          created_at: entry.created_at,
        }}
        entryId={entry.id}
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setVersionsOpen(true);
                loadVersions();
              }}
              disabled={loadingVersions || versionsOpen}
            >
              Previous versions
            </Button>
            {entry.type !== "reading" && (
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            )}
          </div>
        </div>
      </header>

      {versionsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="previous-versions-title"
            className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-card-foreground shadow-lg sm:p-8"
          >
            <h2 id="previous-versions-title" className="text-xl font-medium sm:text-2xl">
              Previous versions
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              {versions.length === 0
                ? "No previous versions yet."
                : "Restore an earlier version of this piece."}
            </p>
            {loadingVersions ? (
              <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
            ) : versions.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">No previous versions yet.</p>
            ) : (
              <div className="mt-4 space-y-3 max-h-[60vh] overflow-y-auto sm:max-h-[70vh]">
                {versions.map((version) => (
                  <button
                    key={version.id}
                    type="button"
                    onClick={() => restoreVersion(version)}
                    disabled={restoring === version.id}
                    className="w-full flex flex-col gap-2 rounded border border-input bg-background p-3 text-left text-sm text-foreground transition-colors hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{formatEntryDate(version.created_at)}</span>
                      {restoring === version.id && <span className="text-[10px] text-muted-foreground">Restoring…</span>}
                    </div>
                    <p className="line-clamp-2 text-muted-foreground">{version.body}</p>
                  </button>
                ))}
              </div>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setVersionsOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      <article className="mx-auto max-w-2xl px-5 py-14 sm:py-20">
        <p className="text-xs uppercase text-muted-foreground">
          {entry.type === "reading" ? "Reading" : entry.type === "poem" ? "Poem" : "Journal"} ·
          {formatEntryDate(entry.created_at)}
          {entry.updated_at !== entry.created_at && ` · edited ${formatEntryDate(entry.updated_at)}`}
          {entry.mood ? ` · ${entry.mood}` : ""}
        </p>

        <h1 className="mt-4 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
          {entry.title || (entry.type === "reading" ? "Untitled reading" : entry.type === "poem" ? "Untitled poem" : "Untitled entry")}
        </h1>

        <div
          className={`mt-10 text-base text-foreground/90 sm:text-lg ${
            entry.type === "reading" ? "poem-text" : entry.type === "poem" ? "poem-text" : "journal-text"
          }`}
        >
          {entry.body || <span className="italic text-muted-foreground">Empty page.</span>}
        </div>

        {entry.type === "reading" && entry.poet && (
          <p className="mt-12 text-base font-medium text-foreground sm:text-lg">
            — {entry.poet}
          </p>
        )}
        {entry.type === "reading" && entry.source && (
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Source: {entry.source}
          </p>
        )}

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

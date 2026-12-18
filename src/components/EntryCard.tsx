import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { formatEntryDate, updateEntry, type Entry } from "@/lib/entries";

export function EntryCard({ entry }: { entry: Entry }) {
  const queryClient = useQueryClient();
  const preview = entry.body.split("\n").slice(0, 2).join("\n");

  const favoriteMutation = useMutation({
    mutationFn: () => updateEntry(entry.id, { is_favorite: !entry.is_favorite }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["entries", updated.id], updated);
      queryClient.invalidateQueries({ queryKey: ["entries"] });
    },
    onError: () => toast.error("Could not update favourite."),
  });

  return (
    <article className="group flex h-full flex-col justify-between rounded-lg border border-border/80 bg-card p-5 transition-colors hover:border-primary/40">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase text-muted-foreground">
              {entry.type === "reading" ? "Reading" : entry.type === "poem" ? "Poem" : "Journal"}
            </span>
            {entry.is_draft && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] uppercase text-secondary-foreground">
                Draft
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label={entry.is_favorite ? "Remove from favourites" : "Add to favourites"}
            onClick={() => favoriteMutation.mutate()}
            className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <Star className={entry.is_favorite ? "h-4 w-4 fill-star text-star" : "h-4 w-4"} />
          </button>
        </div>

        <Link to="/entry/$id" params={{ id: entry.id }} className="mt-3 block">
          <h3 className="text-2xl font-medium text-foreground group-hover:text-primary">
            {entry.title || (entry.type === "poem" ? "Untitled poem" : "Untitled entry")}
          </h3>
          {preview && (
            <p
              className={`mt-2.5 line-clamp-2 text-sm text-muted-foreground ${
                entry.type === "poem" ? "poem-text" : "journal-text"
              }`}
            >
              {preview}
            </p>
          )}
        </Link>
      </div>

      <div className="mt-5 border-t border-border/60 pt-3">
        {entry.mood && (
          <span className="mb-2 inline-flex rounded-full bg-accent px-2.5 py-0.5 text-[11px] capitalize text-accent-foreground">
            {entry.mood}
          </span>
        )}
        <p className="font-serif uppercase tracking-wide text-[11px] text-muted-foreground">
          {formatEntryDate(entry.created_at)}{entry.updated_at !== entry.created_at && ` · edited ${formatEntryDate(entry.updated_at)}`}
        </p>
        {entry.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {entry.tags.map((tag) => (
              <span key={tag} className="text-[11px] text-muted-foreground">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

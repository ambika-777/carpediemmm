import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  MOODS,
  type Entry,
  type EntryType,
  formatEntryDate,
} from "@/lib/entries";
import { Button } from "@/components/ui/button";

interface EntryEditorProps {
  initial: {
    id?: string;
    type: EntryType;
    title: string;
    body: string;
    mood: string | null;
    tags: string[];
    is_favorite: boolean;
    created_at?: string;
  };
  onSave: (draft: {
    type: EntryType;
    title: string;
    body: string;
    mood: string | null;
    tags: string[];
    is_favorite: boolean;
  }) => Promise<Entry | void>;
  onDelete?: () => Promise<void>;
}

export function EntryEditor({ initial, onSave, onDelete }: EntryEditorProps) {
  const [type, setType] = useState<EntryType>(initial.type);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [mood, setMood] = useState<string | null>(initial.mood);
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [tagInput, setTagInput] = useState("");
  const [isFavorite, setIsFavorite] = useState(initial.is_favorite);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const firstRender = useRef(true);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!title.trim() && !body.trim() && !initial.id) return;

    setSaveState("saving");
    const timer = window.setTimeout(async () => {
      try {
        await onSaveRef.current({
          type,
          title: title.trim(),
          body,
          mood,
          tags,
          is_favorite: isFavorite,
        });
        setSaveState("saved");
      } catch (err) {
        setSaveState("error");
        toast.error(err instanceof Error ? err.message : "Could not save changes.");
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [type, title, body, mood, tags, isFavorite, initial.id]);

  function addTag() {
    const cleaned = tagInput.trim().toLowerCase().replace(/^#/, "");
    if (!cleaned || tags.includes(cleaned)) {
      setTagInput("");
      return;
    }
    setTags([...tags, cleaned]);
    setTagInput("");
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border/70 bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Library
          </Link>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {saveState === "saving"
                ? "Saving…"
                : saveState === "saved"
                  ? "Saved"
                  : saveState === "error"
                    ? "Save failed"
                    : initial.created_at
                      ? formatEntryDate(initial.created_at)
                      : "Unsaved draft"}
            </span>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={isFavorite ? "Remove from favourites" : "Add to favourites"}
              onClick={() => setIsFavorite((prev) => !prev)}
            >
              <Star
                className={
                  isFavorite ? "h-4 w-4 fill-star text-star" : "h-4 w-4 text-muted-foreground"
                }
              />
            </Button>

            {onDelete &&
              (confirmDelete ? (
                <div className="flex items-center gap-1">
                  <Button type="button" variant="destructive" size="sm" onClick={onDelete}>
                    Delete
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Delete entry"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap items-center gap-2">
          {(["poem", "journal"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setType(kind)}
              className={
                type === kind
                  ? "rounded-full bg-primary px-3.5 py-1 text-xs font-medium text-primary-foreground"
                  : "rounded-full bg-secondary px-3.5 py-1 text-xs text-muted-foreground hover:text-foreground"
              }
            >
              {kind === "poem" ? "Poem" : "Journal"}
            </button>
          ))}

          <span className="mx-1 text-border">|</span>

          {MOODS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setMood(mood === m.value ? null : m.value)}
              className={
                mood === m.value
                  ? "rounded-full border border-primary/40 bg-accent px-3 py-1 text-xs font-medium text-foreground"
                  : "rounded-full border border-transparent px-3 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
              }
            >
              {m.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={type === "poem" ? "Untitled poem…" : "Title for today…"}
          className="w-full bg-transparent font-serif text-4xl font-medium tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none sm:text-5xl"
        />

        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            type === "poem"
              ? "Begin a line, leave room for the quiet…"
              : "Write whatever is on your mind today…"
          }
          rows={16}
          className={`mt-6 w-full resize-none bg-transparent text-base text-foreground placeholder:text-muted-foreground/50 focus:outline-none sm:text-lg ${
            type === "poem" ? "poem-text" : "journal-text"
          }`}
        />

        <div className="mt-8 border-t border-border/70 pt-5">
          <div className="flex flex-wrap items-center gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground"
              >
                #{tag}
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => setTags(tags.filter((t) => t !== tag))}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTag();
                }
              }}
              onBlur={addTag}
              placeholder="Add a tag…"
              className="w-28 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
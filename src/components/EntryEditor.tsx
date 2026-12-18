import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, ChevronDown, Minus, Plus, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  MORE_MOODS,
  PRIMARY_MOODS,
  type Entry,
  type EntryDraft,
  type EntryType,
  formatEntryDate,
} from "@/lib/entries";
import { Button } from "@/components/ui/button";
import { useFontSize } from "@/lib/preferences";
import { RhymePanel } from "@/components/RhymePanel";

interface EntryEditorProps {
  initial: EntryDraft & {
    id?: string;
    created_at?: string;
  };
  entryId?: string;
  onSave: (draft: EntryDraft) => Promise<Entry | void>;
  onDone: (draft: EntryDraft) => Promise<void>;
  onStartNewPoem: (draft: EntryDraft, nextMood: string | null) => Promise<void>;
  onDelete?: () => Promise<void>;
}

const LOCAL_STORAGE_KEY_PREFIX = "lambent.draft.";

function draftStorageKey(entryId?: string): string {
  return `${LOCAL_STORAGE_KEY_PREFIX}${entryId || "new"}`;
}

export function EntryEditor({
  initial,
  entryId,
  onSave,
  onDone,
  onStartNewPoem,
  onDelete,
}: EntryEditorProps) {
  const [type, setType] = useState<EntryType>(initial.type);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [mood, setMood] = useState<string | null>(initial.mood);
  const [poet, setPoet] = useState<string | null>(initial.poet ?? null);
  const [source, setSource] = useState<string | null>(initial.source ?? null);
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [tagInput, setTagInput] = useState("");
  const [isFavorite, setIsFavorite] = useState(initial.is_favorite);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showMoreMoods, setShowMoreMoods] = useState(false);
  const [pendingMood, setPendingMood] = useState<{ value: string | null } | null>(null);
  const [startingNew, setStartingNew] = useState(false);
  const [doneSaving, setDoneSaving] = useState(false);
  const [fontSize, setFontSize] = useFontSize();
  const [showRhymePanel, setShowRhymePanel] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const textareaStyle = { fontSize: `${fontSize}px` };

  const firstRender = useRef(true);
  const saveTimerRef = useRef<number | null>(null);
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const entryIdRef = useRef(entryId ?? initial.id ?? null);

  function draftStorageKey(): string {
    return `${LOCAL_STORAGE_KEY_PREFIX}${entryIdRef.current ?? "new"}`;
  }

  // Keep localStorage key in sync when the entry id becomes known (e.g. after the
  // first save of a new entry) and when the entryId prop changes.
  useEffect(() => {
    if (entryId !== undefined && entryId !== entryIdRef.current) {
      entryIdRef.current = entryId;
    }
  }, [entryId]);

  function currentDraft(): EntryDraft {
    return {
      type,
      title: title.trim(),
      body,
      mood,
      poet,
      source,
      tags,
      is_favorite: isFavorite,
      is_draft: initial.is_draft,
    };
  }

  function insertRhymedWord(word: string) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const pos = textarea.selectionStart;
    const textBefore = body.slice(0, pos);
    const match = textBefore.match(/([a-zA-Z']+)$/);
    const matchedWord = match?.[1];
    if (matchedWord) {
      const start = pos - matchedWord.length;
      const newBody = body.slice(0, start) + word + body.slice(pos);
      setBody(newBody);
      // Move cursor after inserted word
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + word.length;
        textarea.focus();
      }, 0);
    } else {
      // No word to replace, just insert at cursor
      const newBody = body.slice(0, pos) + word + body.slice(pos);
      setBody(newBody);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = pos + word.length;
        textarea.focus();
      }, 0);
    }
  }

  function clearPendingTimer() {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }

  // Persist unsaved draft to localStorage keyed by entry id so it survives a reload.
  function persistDraft() {
    try {
      const key = draftStorageKey();
      const payload = JSON.stringify({
        type,
        title,
        body,
        mood,
        poet,
        source,
        tags,
        is_favorite: isFavorite,
        is_draft: initial.is_draft,
        updated_at: new Date().toISOString(),
      });
      window.localStorage.setItem(key, payload);
    } catch {
      // localStorage may be unavailable or quota-exceeded — best effort only.
    }
  }

  function clearPersistedDraft() {
    try {
      window.localStorage.removeItem(draftStorageKey());
    } catch {
      // best effort only
    }
  }

  function restorePersistedDraft(): EntryDraft | null {
    try {
      const raw = window.localStorage.getItem(draftStorageKey());
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        type: parsed.type ?? initial.type,
        title: parsed.title ?? "",
        body: parsed.body ?? "",
        mood: parsed.mood ?? null,
        tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        is_favorite: !!parsed.is_favorite,
        is_draft: true,
      } as EntryDraft;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;

      // On first render, restore from localStorage if we have no initial body/title.
      const restored = restorePersistedDraft();
      if (
        restored &&
        !title.trim() &&
        !body.trim() &&
        (restored.title.trim() || restored.body.trim())
      ) {
        setType(restored.type);
        setTitle(restored.title);
        setBody(restored.body);
        setMood(restored.mood);
        setTags(restored.tags);
        setIsFavorite(restored.is_favorite);
      }
      return;
    }

    if (!title.trim() && !body.trim() && !initial.id) return;

    setSaveState("saving");
    const timer = window.setTimeout(() => {
      const request = saveQueueRef.current
        .catch(() => undefined)
        .then(() => onSaveRef.current(currentDraft()));
      saveQueueRef.current = request;

      request
        .then((saved) => {
          setSaveState("saved");
          persistDraft();
          if (saved && saved.id) entryIdRef.current = saved.id;
          if (saved && entryIdRef.current) clearPersistedDraft();
        })
        .catch((err) => {
          setSaveState("error");
          persistDraft();
          toast.error(err instanceof Error ? err.message : "Could not save changes.");
        });
    }, 700);
    saveTimerRef.current = timer;

    return () => {
      window.clearTimeout(timer);
      if (saveTimerRef.current === timer) saveTimerRef.current = null;
    };
  }, [type, title, body, mood, tags, isFavorite, initial.id, initial.is_draft]);

  // Persist draft whenever it changes (off the autosave timer so the latest text
  // is stored even if the save hasn't fired yet).
  useEffect(() => {
    if (firstRender.current) return;
    if (!title.trim() && !body.trim() && !initial.id) return;
    persistDraft();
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

  function requestMood(nextMood: string | null) {
    if (nextMood === mood) return;

    if (nextMood !== mood && (title.trim() || body.trim())) {
      // Entry has content — save current entry and open a new empty entry with the new mood
      onStartNewPoem(currentDraft(), nextMood);
    } else {
      setMood(nextMood);
    }
  }

  async function handleDone() {
    clearPendingTimer();
    setDoneSaving(true);
    setSaveState("saving");
    try {
      await saveQueueRef.current.catch(() => undefined);
      await onDone({ ...currentDraft(), is_draft: false });
      setSaveState("saved");
      clearPersistedDraft();
    } catch (err) {
      setSaveState("error");
      toast.error(err instanceof Error ? err.message : "Could not finish this piece.");
    } finally {
      setDoneSaving(false);
    }
  }

  async function handleStartNew() {
    if (!pendingMood) return;
    clearPendingTimer();
    setStartingNew(true);
    try {
      await saveQueueRef.current.catch(() => undefined);
      await onStartNewPoem(currentDraft(), pendingMood.value);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start a new poem.");
      setStartingNew(false);
    }
  }

  function renderMood(m: { value: string; label: string }) {
    return (
      <button
        key={m.value}
        type="button"
        onClick={() => requestMood(mood === m.value ? null : m.value)}
        className={
          mood === m.value
            ? "rounded-full border border-primary/40 bg-accent px-3 py-1 text-xs font-medium text-foreground"
            : "rounded-full border border-transparent px-3 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
        }
      >
        {m.label}
      </button>
    );
  }

  return (
    <div className="min-h-screen bg-background paper-grain">
      <header className="sticky top-0 z-10 border-b border-border/70 bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Library
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="hidden sm:block text-xs text-muted-foreground transition-opacity duration-300" aria-live="polite">
              {saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved" : ""}
            </span>

            <button
              type="button"
              onClick={() => setShowRhymePanel((open) => !open)}
              className="text-xs text-muted-foreground hover:text-foreground hover:underline transition-colors whitespace-nowrap"
              aria-label={showRhymePanel ? "Hide rhyme panel" : "Show rhyme panel"}
            >
              {showRhymePanel ? "hide rhymes" : "show rhymes"}
            </button>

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

            <div className="rounded-md border border-border flex items-center gap-0">
              <button
                type="button"
                onClick={() => setFontSize(Math.max(12, fontSize - 2))}
                className="px-2 py-1 text-xs border-r border-border text-muted-foreground hover:text-foreground hover:bg-accent"
                aria-label="Smaller text"
              >
                A−
              </button>
              <span
                onClick={() => setFontSize(18)}
                className="px-2 py-1 text-xs text-foreground cursor-pointer select-none hover:bg-accent"
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setFontSize(18);
                  }
                }}
              >
                <span className="whitespace-nowrap">{fontSize} px</span>
              </span>
              <button
                type="button"
                onClick={() => setFontSize(Math.min(28, fontSize + 2))}
                className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-accent"
                aria-label="Larger text"
              >
                A+
              </button>
            </div>
            <Button type="button" size="sm" onClick={handleDone} disabled={doneSaving}>
              <Check className="h-4 w-4" />
              {doneSaving ? "Finishing…" : "Done"}
            </Button>
          </div>
        </div>
        <span className="block px-5 pb-2 text-right text-[11px] text-muted-foreground sm:hidden" aria-live="polite">
          {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : ""}
        </span>
      </header>

      <RhymePanel
        isOpen={showRhymePanel}
        onClose={() => setShowRhymePanel(false)}
        editorRef={textareaRef}
        body={body}
        onInsert={insertRhymedWord}
      />

      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
        <div className="max-w-[65ch] mx-auto">
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={type === "poem" ? "Untitled poem…" : "Title for today…"}
            className="w-full bg-transparent font-serif text-4xl font-medium tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none sm:text-5xl"
          />

          <textarea
            ref={textareaRef}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={
              type === "poem"
                ? "Begin a line, leave room for the quiet…"
                : "Write whatever is on your mind today…"
            }
            rows={16}
            style={textareaStyle}
            className={`mt-6 w-full resize-none bg-transparent text-foreground placeholder:text-muted-foreground/50 focus:outline-none sm:text-lg leading-1.9 ${
              type === "poem" ? "poem-text" : "journal-text"
            }`}
          />

          <details className="mt-8 border border-border/70 rounded-lg">
            <summary className="flex items-center justify-between gap-2 cursor-pointer list-none font-medium text-foreground">
              <span>Details</span>
              <span className="text-xs text-muted-foreground">
                {type === "poem" ? "Poem" : type === "journal" ? "Journal" : "Reading"}{
                  mood ? ` · ${mood}` : ""
                }
              </span>
            </summary>
            <div className="p-4 pt-2">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {type !== "reading" &&
                  (["poem", "journal"] as const).map((kind) => (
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

                {PRIMARY_MOODS.map(renderMood)}
                <button
                  type="button"
                  aria-label={showMoreMoods ? "Fewer moods" : "More moods"}
                  aria-expanded={showMoreMoods}
                  onClick={() => setShowMoreMoods((open) => !open)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showMoreMoods ? "rotate-180" : ""}`}
                  />
                </button>
                {showMoreMoods && MORE_MOODS.map(renderMood)}
              </div>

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
                      onClick={() => setTags(tags.filter((item) => item !== tag))}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagInput}
                  onChange={(event) => setTagInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === ",") {
                      event.preventDefault();
                      addTag();
                    }
                  }}
                  onBlur={addTag}
                  placeholder="Add a tag…"
                  className="w-28 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
                />
              </div>
            </div>
          </details>
        </div>
      </main>

      {pendingMood && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mood-choice-title"
            className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-card-foreground shadow-lg"
          >
            <h2 id="mood-choice-title" className="text-2xl font-medium">
              A different feeling?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              This one already has a feeling. Want to take it somewhere new, or start fresh?
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                disabled={startingNew}
                onClick={handleStartNew}
              >
                {startingNew ? "Saving…" : "Write a new one"}
              </Button>
              <Button
                type="button"
                disabled={startingNew}
                onClick={() => {
                  setMood(pendingMood.value);
                  setPendingMood(null);
                }}
              >
                Stick with this one
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setPendingMood(null);
                }}
              >
                Don't change
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

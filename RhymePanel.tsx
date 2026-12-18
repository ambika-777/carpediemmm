import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

const STOP_WORDS = new Set([
  "the", "a", "be", "it", "by", "my", "so", "go", "do", "to",
  "of", "in", "on", "is", "at", "or", "an", "and", "but", "for",
  "if", "we", "he", "she", "me", "us", "you", "i"
]);

type Mode = "rhymes" | "near" | "phrases" | "meaning";

const MODES: { id: Mode; label: string }[] = [
  { id: "rhymes", label: "rhymes" },
  { id: "near", label: "near" },
  { id: "phrases", label: "phrases" },
  { id: "meaning", label: "meaning" },
];

interface WordResult {
  word: string;
  score: number;
  numSyllables?: number;
  tags?: string[];
}

// Datamuse returns a per-million frequency in the tags as "f:12.34".
// Anything under this is dialect or dead vocabulary and only clutters the list.
const MIN_FREQUENCY = 0.01;

function frequencyOf(r: WordResult): number | null {
  const tag = r.tags?.find((t) => t.startsWith("f:"));
  return tag ? Number(tag.slice(2)) : null;
}

interface WordData {
  rhymes: string[];
  near: string[];
  phrases: string[];
  meaning: string[];
}

const CACHE: Record<string, WordData> = {};

async function fetchWords(word: string, rel: "rel_rhy" | "rel_nry" | "rel_syn" | "ml"): Promise<WordResult[]> {
  const res = await fetch(`https://api.datamuse.com/words?${rel}=${encodeURIComponent(word)}&max=60&md=f`);
  if (!res.ok) throw new Error("no connection");
  return res.json();
}

function countSyllables(word: string): number {
  const vowels = word.toLowerCase().match(/[aeiouy]+/g);
  return vowels ? vowels.length : 1;
}

function rank(results: WordResult[], targetSyllables: number, allowSpaces: boolean): string[] {
  const seen = new Set<string>();
  return results
    .filter((r) => {
      const w = r.word.toLowerCase().trim();
      if (!allowSpaces && w.includes(" ")) return false;
      if (!allowSpaces && STOP_WORDS.has(w)) return false;
      const f = frequencyOf(r);
      if (f !== null && f < MIN_FREQUENCY) return false;
      if (seen.has(w)) return false;
      seen.add(w);
      return true;
    })
    .sort((a, b) => {
      const aS = a.numSyllables ?? countSyllables(a.word);
      const bS = b.numSyllables ?? countSyllables(b.word);
      const aDiff = Math.abs(aS - targetSyllables);
      const bDiff = Math.abs(bS - targetSyllables);
      if (aDiff !== bDiff) return aDiff - bDiff;
      return (b.score ?? 0) - (a.score ?? 0);
    })
    .map((r) => r.word)
    .slice(0, 40);
}

async function fetchAll(word: string): Promise<WordData> {
  const target = countSyllables(word);
  const [rhy, nry, syn, ml] = await Promise.all([
    fetchWords(word, "rel_rhy"),
    fetchWords(word, "rel_nry"),
    fetchWords(word, "rel_syn"),
    fetchWords(word, "ml"),
  ]);
  const meaning = [...syn, ...ml];
  return {
    rhymes: rank(rhy, target, false),
    near: rank(nry, target, false),
    phrases: rank(rhy, target, true).filter((w) => w.includes(" ")),
    meaning: rank(meaning, target, false),
  };
}

const EMPTY: Record<Mode, string> = {
  rhymes: "no perfect rhymes for this one.",
  near: "no near rhymes either.",
  phrases: "no rhyming phrases.",
  meaning: "nothing close in meaning.",
};

interface RhymePanelProps {
  isOpen: boolean;
  onClose: () => void;
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  body: string;
  onInsert: (word: string) => void;
}

export function RhymePanel({ isOpen, onClose, editorRef, body, onInsert }: RhymePanelProps) {
  const [word, setWord] = useState("");
  const [mode, setMode] = useState<Mode>("rhymes");
  const [data, setData] = useState<WordData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function wordAtCursor(): string {
    const textarea = editorRef.current;
    if (!textarea) return "";
    const match = body.slice(0, textarea.selectionStart).match(/([a-zA-Z']+)$/);
    return match?.[1] ? match[1].toLowerCase() : "";
  }

  function search(next: string) {
    const clean = next.trim().toLowerCase();
    if (!clean) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (CACHE[clean]) {
      setData(CACHE[clean]);
      setError(false);
      return;
    }
    debounceRef.current = window.setTimeout(async () => {
      setLoading(true);
      setError(false);
      try {
        const result = await fetchAll(clean);
        CACHE[clean] = result;
        setData(result);
      } catch {
        setError(true);
        setData(null);
      } finally {
        setLoading(false);
      }
    }, 250);
  }

  // Opening: start from the word under the cursor, or the last word on the page.
  useEffect(() => {
    if (!isOpen) return;
    const atCursor = wordAtCursor();
    const last = body.trim().match(/([a-zA-Z']+)\s*$/)?.[1]?.toLowerCase() ?? "";
    const start = atCursor || last;
    setWord(start);
    if (start) search(start);
    else setData(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // While open, follow the cursor as she writes.
  useEffect(() => {
    if (!isOpen) return;
    const atCursor = wordAtCursor();
    if (atCursor && atCursor !== word) {
      setWord(atCursor);
      search(atCursor);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    }
    if (isOpen) {
      document.addEventListener("keydown", onKey);
      document.addEventListener("mousedown", onClickOutside);
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [isOpen, onClose]);

  useEffect(() => () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
  }, []);

  if (!isOpen) return null;

  const words = data ? data[mode] : [];

  return (
    <div ref={panelRef} className="border-t border-border/70 bg-background/95">
      <div className="mx-auto max-w-3xl px-5 py-3">
        <div className="flex items-center gap-3">
          <input
            value={word}
            onChange={(e) => {
              setWord(e.target.value);
              search(e.target.value);
            }}
            placeholder="word"
            aria-label="Word to search"
            className="w-28 shrink-0 rounded-none border-0 border-b border-border/70 bg-transparent pb-0.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-foreground/60"
          />
          <div className="flex flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={
                  m.id === mode
                    ? "shrink-0 border-b border-foreground/60 pb-0.5 text-xs text-foreground"
                    : "shrink-0 border-b border-transparent pb-0.5 text-xs text-muted-foreground hover:text-foreground"
                }
              >
                {m.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 min-h-[2.25rem]">
          {loading && <p className="text-sm text-muted-foreground">looking…</p>}
          {!loading && error && <p className="text-sm text-muted-foreground">no connection</p>}
          {!loading && !error && !word.trim() && (
            <p className="text-sm text-muted-foreground">type a word, or put the cursor in one.</p>
          )}
          {!loading && !error && word.trim() && data && words.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {EMPTY[mode]}
              {mode === "rhymes" && data.near.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMode("near")}
                  className="ml-2 text-primary underline underline-offset-4"
                >
                  near rhymes
                </button>
              )}
            </p>
          )}
          {!loading && !error && words.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {words.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    onInsert(w);
                    onClose();
                  }}
                  className="text-sm text-foreground transition-colors hover:text-primary"
                >
                  {w}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

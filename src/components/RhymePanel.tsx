import { useEffect, useRef, useState, useCallback } from "react";
import { X } from "lucide-react";

const STOP_WORDS = new Set([
  "the", "a", "be", "it", "by", "my", "so", "go", "do", "to",
  "of", "in", "on", "is", "at", "or", "an", "and", "but", "for",
  "if", "we", "he", "she", "me", "us", "you", "i"
]);

const CACHE: Record<string, RhymeData> = {};

interface RhymeData {
  rhymes: string[];
  nearRhymes: string[];
  synonyms: string[];
}

interface WordResult {
  word: string;
  score: number;
  numSyllables?: number;
}

async function fetchWords(
  word: string,
  rel: "rel_rhy" | "rel_nry" | "rel_syn" | "ml"
): Promise<WordResult[]> {
  const res = await fetch(
    `https://api.datamuse.com/words?${rel}=${encodeURIComponent(word)}&max=40`
  );
  if (!res.ok) throw new Error("no connection");
  return res.json();
}

function countSyllables(word: string): number {
  const vowels = word.toLowerCase().match(/[aeiouy]+/g);
  return vowels ? vowels.length : 1;
}

function filterAndRank(
  word: string,
  results: WordResult[],
  targetSyllables: number
): string[] {
  const seen = new Set<string>();
  return results
    .filter((r) => {
      const w = r.word.toLowerCase();
      if (w.includes(" ")) return false;
      if (STOP_WORDS.has(w)) return false;
      if (seen.has(w)) return false;
      seen.add(w);
      return true;
    })
    .sort((a, b) => {
      const aSyllables = a.numSyllables ?? countSyllables(a.word);
      const bSyllables = b.numSyllables ?? countSyllables(b.word);
      const aDiff = Math.abs(aSyllables - targetSyllables);
      const bDiff = Math.abs(bSyllables - targetSyllables);
      if (aDiff !== bDiff) return aDiff - bDiff;
      return (b.score ?? 0) - (a.score ?? 0);
    })
    .map((r) => r.word);
}

async function fetchAll(word: string): Promise<RhymeData> {
  const targetSyllables = countSyllables(word);
  const [rhymes, nearRhymes, synonyms] = await Promise.all([
    fetchWords(word, "rel_rhy"),
    fetchWords(word, "rel_nry"),
    fetchWords(word, "ml"),
  ]);
  return {
    rhymes: filterAndRank(word, rhymes, targetSyllables),
    nearRhymes: filterAndRank(word, nearRhymes, targetSyllables),
    synonyms: filterAndRank(word, synonyms, targetSyllables),
  };
}

interface RhymePanelProps {
  isOpen: boolean;
  onClose: () => void;
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  body: string;
  onInsert: (word: string) => void;
}

export function RhymePanel({
  isOpen,
  onClose,
  editorRef,
  body,
  onInsert,
}: RhymePanelProps) {
  const [searchedWord, setSearchedWord] = useState("");
  const [data, setData] = useState<RhymeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const justOpenedRef = useRef(true);

  function getWordAtCursor(): string {
    const textarea = editorRef.current;
    if (!textarea) return "";
    const pos = textarea.selectionStart;
    const text = body.slice(0, pos);
    const match = text.match(/([a-zA-Z']+)$/);
    const word = match?.[1];
    return word ? word.toLowerCase() : "";
  }

  function fetchWithDebounce(word: string) {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      if (CACHE[word]) {
        setData(CACHE[word]);
        setError(false);
        return;
      }
      setLoading(true);
      setError(false);
      try {
        const result = await fetchAll(word);
        CACHE[word] = result;
        setData(result);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    }, 250);
  }

  useEffect(() => {
    if (isOpen) {
      justOpenedRef.current = true;
      const word = getWordAtCursor();
      setSearchedWord(word);
      if (word) fetchWithDebounce(word);
    }
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [isOpen, body, editorRef]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", onKeyDown);
      document.addEventListener("mousedown", onClickOutside);
    }
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [isOpen, onClose]);

  function renderGroup(label: string, words: string[]) {
    if (!words.length) return null;
    return (
      <div key={label} className="space-y-2">
        <div className="text-[11px] text-muted-foreground font-medium tracking-wide uppercase">
          {label}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {words.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                onInsert(w);
                onClose();
              }}
              className="text-sm text-foreground hover:text-primary transition-colors whitespace-nowrap"
            >
              {w}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      className="border-t border-border/70 bg-background/95 backdrop-blur-sm paper-grain"
      style={{ animation: "slideDown 150ms ease-out" }}
    >
      <div className="mx-auto max-w-3xl px-5 py-3">
        <div className="flex items-center justify-between gap-3">
          {searchedWord && (
            <span className="text-sm font-medium text-foreground">
              "{searchedWord}"
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded"
            aria-label="Close rhyme panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="mt-3 text-sm text-muted-foreground">loading…</div>
        )}

        {error && (
          <div className="mt-3 text-sm text-muted-foreground">no connection</div>
        )}

        {!loading && !error && data && (
          <>
            {renderGroup("rhymes", data.rhymes)}
            {renderGroup("near rhymes", data.nearRhymes)}
            {renderGroup("similar meaning", data.synonyms)}
          </>
        )}

        {!loading && !error && data && !data.rhymes.length && !data.nearRhymes.length && !data.synonyms.length && (
          <div className="mt-3 text-sm text-muted-foreground">no matches</div>
        )}
      </div>
    </div>
  );
}
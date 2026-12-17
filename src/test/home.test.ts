import { describe, expect, it } from "vitest";
import { MORE_MOODS, PRIMARY_MOODS, type Entry } from "@/lib/entries";
import { getDailyQuietLine, getWeeklyRememberedPoem } from "@/lib/home";

function makeEntry(overrides: Partial<Entry>): Entry {
  return {
    id: "entry-1",
    user_id: "user-1",
    type: "poem",
    title: "An old poem",
    body: "First line\nSecond line",
    mood: "nostalgic",
    tags: [],
    is_favorite: false,
    is_draft: false,
    poet: null,
    source: null,
    created_at: "2026-11-01T10:00:00.000Z",
    updated_at: "2026-11-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("Quietleaf homepage", () => {
  it("keeps the three primary mood chips and four additional moods", () => {
    expect(PRIMARY_MOODS.map((mood) => mood.label)).toEqual(["Happy", "Sad", "Melancholic"]);
    expect(MORE_MOODS.map((mood) => mood.label)).toEqual([
      "Nostalgic",
      "Hopeful",
      "Angry",
      "Lonely",
    ]);
  });

  it("uses a stable quiet line for each day", () => {
    const today = new Date("2026-12-08T10:00:00.000Z");
    expect(getDailyQuietLine(today)).toBe(getDailyQuietLine(today));
    expect(getDailyQuietLine(today)).not.toBe(
      getDailyQuietLine(new Date("2026-12-09T10:00:00.000Z")),
    );
  });

  it("remembers one finished poem that is at least seven days old", () => {
    const now = new Date("2026-12-08T10:00:00.000Z");
    const oldPoem = makeEntry({ id: "old-poem" });
    const entries = [
      oldPoem,
      makeEntry({ id: "recent-poem", created_at: "2026-12-07T10:00:00.000Z" }),
      makeEntry({ id: "old-draft", is_draft: true, created_at: "2026-11-02T10:00:00.000Z" }),
      makeEntry({ id: "old-journal", type: "journal", created_at: "2026-11-03T10:00:00.000Z" }),
    ];

    expect(getWeeklyRememberedPoem(entries, now)).toEqual(oldPoem);
    expect(getWeeklyRememberedPoem(entries, now)).toEqual(oldPoem);
  });
});

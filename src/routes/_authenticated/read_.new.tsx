import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatEntryDate } from "@/lib/entries";

export const Route = createFileRoute("/_authenticated/read_/new")({
  component: ReadNewPage,
});

function ReadNewPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [poet, setPoet] = useState("");
  const [source, setSource] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();

    if (!title.trim() || !body.trim() || !poet.trim() || !source.trim()) {
      toast.error("Title, poem, poet, and source are all required.");
      return;
    }

    setIsSaving(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        toast.error("Please sign in to save your reading.");
        return;
      }

      const { data, error } = await supabase
        .from("entries")
        .insert({
          user_id: user.id,
          type: "reading",
          title: title.trim(),
          body,
          poet: poet.trim(),
          source: source.trim(),
          is_draft: false,
          is_favorite: false,
          tags: [],
          mood: null,
        })
        .select("*")
        .single();

      if (error) throw error;

      toast.success("Reading saved.");
      navigate({ to: `/read/${data.id}`, replace: true });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save this reading.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-3">
          <Link
            to="/read"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Read
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
        <div className="mb-8 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            Add a reading
          </h1>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div>
            <label className="block text-xs uppercase text-muted-foreground mb-2">
              Title
            </label>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Untitled poem…"
              className="w-full font-serif text-2xl font-medium tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none sm:text-3xl"
            />
          </div>

          <div>
            <label className="block text-xs uppercase text-muted-foreground mb-2">
              Poem
            </label>
            <Textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Paste the poem here…"
              rows={14}
              className="w-full resize-none bg-transparent text-base text-foreground placeholder:text-muted-foreground/50 focus:outline-none sm:text-lg poem-text"
            />
          </div>

          <div>
            <label className="block text-xs uppercase text-muted-foreground mb-2">
              Poet
            </label>
            <Input
              value={poet}
              onChange={(event) => setPoet(event.target.value)}
              placeholder="The poet's name…"
              className="w-full text-base text-foreground focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs uppercase text-muted-foreground mb-2">
              Source <span className="text-destructive">*</span>
            </label>
            <Input
              value={source}
              onChange={(event) => setSource(event.target.value)}
              placeholder="Where the poem came from (required)…"
              className="w-full text-base text-foreground focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Tell us where this poem came from so it stays attributed.
            </p>
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={isSaving}
            className="mt-4"
          >
            {isSaving ? "Saving…" : "Save reading"}
          </Button>
        </form>

        <p className="mt-8 text-xs text-center text-muted-foreground">
          Reading saved to your private library — only you can see it.
        </p>
      </main>
    </div>
  );
}

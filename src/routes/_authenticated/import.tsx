import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { AlertDialogContent } from "@/components/ui/alert-dialog";
import { AlertDialogAction } from "@/components/ui/alert-dialog";
import { AlertDialogCancel } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => ({
    meta: [
      { title: "Import Poems — Lambent" },
      { name: "description", content: "Import poems from text into Lambent." },
      { property: "og:title", content: "Import Poems — Lambent" },
      { property: "og:description", content: "Import poems from text into Lambent." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImportPage,
});

function ImportPage() {
  const { user } = Route.useRouteContext();
  const [text, setText] = useState("");
  const [blockCount, setBlockCount] = useState(0);
  const [blocks, setBlocks] = useState<Array<{ title: string; body: string }>>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Parse the textarea text on input
  const parseBlocks = (): Array<{ title: string; body: string }> => {
    const lines = text.split("\n");
    const result: Array<{ title: string; body: string }> = [];
    let currentTitle = "";
    let currentBodyLines: string[] = [];
    let inBlock = false;

    for (const line of lines) {
      if (line === "---") {
        // End of a block
        if (inBlock && currentTitle.trim()) {
          const body = currentBodyLines.filter(l => l.trim()).join("\n").trim();
          result.push({
            title: currentTitle.trim(),
            body: body || "",
          });
        }
        currentTitle = "";
        currentBodyLines = [];
        inBlock = false;
      } else {
        if (!inBlock) {
          // First non-dash line of a block is the title
          currentTitle = line;
          inBlock = true;
        } else {
          currentBodyLines.push(line);
        }
      }
    }
    // Handle last block if file doesn't end with ---
    if (inBlock && currentTitle.trim()) {
      const body = currentBodyLines.filter(l => l.trim()).join("\n").trim();
      result.push({
        title: currentTitle.trim(),
        body: body || "",
      });
    }

    return result;
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    const blocks = parseBlocks();
    setBlocks(blocks);
    setBlockCount(blocks.length);
  };

  const handleImport = async () => {
    if (!user) {
      toast.error("Please sign in to import poems.");
      return;
    }

    // Filter out empty blocks (where both title and body are empty/whitespace)
    const validBlocks = blocks.filter(
      (b) => b.title.trim() || b.body.trim()
    );

    if (validBlocks.length === 0) {
      toast.error("Please check your text format. Each block should have a title and body separated by '---'.");
      return;
    }

    setIsSaving(true);

    try {
      // Insert all blocks as entries for the current user
      const { data, error } = await supabase
        .from("entries")
        .insert(
          validBlocks.map((b) => ({
            user_id: user.id,
            type: "poem",
            title: b.title.trim(),
            body: b.body.trim(),
            mood: null,
            tags: [],
            is_draft: false,
            is_favorite: false,
          }))
        )
        .select("*");

      if (error) throw error;

      setShowConfirm(true);
      setText("");
      setBlocks([]);
      setBlockCount(0);

      toast.success(`${data.length} poems imported successfully`);
    } catch (err: any) {
      console.error("Import error:", err);
      toast.error(err.message || "Unknown error occurred");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-5 py-10">

        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-medium text-foreground mb-2">Import Poems</h1>
          <p className="text-sm text-muted-foreground">
            Paste your poems below, separated by lines containing three dashes (---).
          </p>
        </div>

        {/* Textarea */}
        <div className="mb-6 rounded-lg border border-border/70 bg-card p-5">
          <textarea
            rows={10}
            onChange={handleTextChange}
            value={text}
            className="w-full rounded-lg border border-border p-3 text-sm resize-none placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="Paste poems here, each block separated by ---\n\nExample:\nMy Title\nThis is the body of the poem\n---\nAnother Title\nMore body text here\n---\n..."
          />
        </div>

        {/* Preview */}
        {blocks.length > 0 && (
          <div className="mb-6 p-4 rounded-lg border border-border/50 bg-card/50">
            <h3 className="text-sm font-medium text-muted-foreground mb-2">Preview ({blocks.length} blocks found)</h3>
            <div className="space-y-2 text-xs text-muted-foreground">
              {blocks.map((b, i) => (
                <div key={i} className="border-b border-border/50 pb-2">
                  <strong>Block {i + 1}:</strong> <span className="font-medium">{b.title || '(untitled)'}</span>
                  <div className="mt-1">{b.body ? `${b.body.substring(0, 80)}${b.body.length > 80 ? '...' : ''}` : '(no body)'}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action button */}
        <Button
          onClick={handleImport}
          disabled={isSaving || blocks.length === 0}
          className="w-full"
        >
          {isSaving ? "Saving..." : `Import ${blocks.length} poems`}
        </Button>

        {/* Confirmation */}
        {showConfirm && (
          <AlertDialog>
            <AlertDialogContent>
              <p>Successfully imported <strong>{blocks.length}</strong> poems. Clear the box?</p>
            </AlertDialogContent>
            <AlertDialogAction onClick={() => {
              setShowConfirm(false);
              setText("");
              setBlocks([]);
              setBlockCount(0);
            }}>
              Clear
            </AlertDialogAction>
            <AlertDialogCancel>Keep poems</AlertDialogCancel>
          </AlertDialog>
        )}

      </div>
    </div>
  );
}
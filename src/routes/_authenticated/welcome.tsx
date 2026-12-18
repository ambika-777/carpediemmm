import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectItem, SelectTrigger, SelectContent, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/welcome")({
  head: () => ({
    meta: [
      { title: "Welcome — Lambent" },
      { name: "description", content: "Tell us your name and writing type." },
    ],
  }),
  component: WelcomePage,
});

function WelcomePage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [writes, setWrites] = useState<"poems" | "journal entries" | "both">("poems");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user && data.user.user_metadata["display_name"]) {
        navigate({ to: "/", replace: true });
      }
    });
  }, [navigate]);

  const handleContinue = async () => {
    if (!name.trim()) {
      toast.error("Please enter your name.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: {
          display_name: name.trim(),
          writes,
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      navigate({ to: "/", replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-sm:max-w-sm">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-primary">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path fill="currentColor" d="M12 3l9.02 8.98L15 21l-5-1.11L12 3zM12 4l-3.5 4.31L7 10l5.54-1.16L12 4zM2 4h4l2.93 8H5l2.94-8H2zm10 16H5l2.93-8H15l2.94 8z" />
            </svg>
          </div>
          <h1 className="text-4xl font-medium tracking-tight text-foreground">Lambent</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Welcome to your notebook.
          </p>
        </div>

        <form onSubmit={e => { e.preventDefault(); void handleContinue(); }} className="rounded-lg border border-border bg-card p-6">
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="writes">What do you write?</Label>
              <Select onValueChange={(val) => setWrites(val as "poems" | "journal entries" | "both")}>
                <SelectTrigger id="writes">
                  <SelectValue placeholder="Select writing type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="poems">I write poems</SelectItem>
                  <SelectItem value="journal entries">I write journal entries</SelectItem>
                  <SelectItem value="both">I write both</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? "Saving…" : "Continue"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
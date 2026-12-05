import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Feather } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthMode = "signin" | "signup" | "forgot";

function safeRedirect(raw: unknown): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in — Quietleaf" },
      { name: "description", content: "Sign in to your private poetry and journal space." },
      { property: "og:title", content: "Sign in — Quietleaf" },
      { property: "og:description", content: "Sign in to your private poetry and journal space." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect: rawRedirect } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        navigate({ to: safeRedirect(rawRedirect) as "/", replace: true });
      }
    });
  }, [navigate, rawRedirect]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      toast.error("Please enter your email address.");
      return;
    }
    if (mode !== "forgot" && password.length < 6) {
      toast.error("Password should be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        navigate({ to: safeRedirect(rawRedirect) as "/", replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        if (data.session) {
          navigate({ to: safeRedirect(rawRedirect) as "/", replace: true });
        } else {
          setConfirmSent(true);
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          toast.error(error.message);
          return;
        }
        setResetSent(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-primary">
            <Feather className="h-5 w-5" />
          </div>
          <h1 className="text-4xl font-medium tracking-tight text-foreground">Quietleaf</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            A private notebook for poems &amp; journal pages.
          </p>
        </div>

        {confirmSent ? (
          <div className="rounded-lg border border-border bg-card p-6 text-center">
            <h2 className="text-xl font-medium text-foreground">Check your email</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              We sent a confirmation link to <span className="text-foreground">{email}</span>. Open
              it to unlock your notebook.
            </p>
            <Button
              type="button"
              variant="ghost"
              className="mt-4"
              onClick={() => {
                setConfirmSent(false);
                setMode("signin");
              }}
            >
              Back to sign in
            </Button>
          </div>
        ) : resetSent ? (
          <div className="rounded-lg border border-border bg-card p-6 text-center">
            <h2 className="text-xl font-medium text-foreground">Reset link sent</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Check <span className="text-foreground">{email}</span> for a link to choose a new
              password.
            </p>
            <Button
              type="button"
              variant="ghost"
              className="mt-4"
              onClick={() => {
                setResetSent(false);
                setMode("signin");
              }}
            >
              Back to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-border bg-card p-6">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? "Please wait…"
                : mode === "signin"
                  ? "Open notebook"
                  : mode === "signup"
                    ? "Create private notebook"
                    : "Send reset link"}
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
              {mode === "signin" ? (
                <>
                  <button
                    type="button"
                    className="underline-offset-4 hover:text-foreground hover:underline"
                    onClick={() => setMode("signup")}
                  >
                    New here? Create account
                  </button>
                  <button
                    type="button"
                    className="underline-offset-4 hover:text-foreground hover:underline"
                    onClick={() => setMode("forgot")}
                  >
                    Forgot password?
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="underline-offset-4 hover:text-foreground hover:underline"
                  onClick={() => setMode("signin")}
                >
                  Already have a notebook? Sign in
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Feather, LogOut, Sun, Moon, Monitor, Type, TextQuote, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useTheme, useFontSize, ThemeChoice, FontSizeChoice } from "@/lib/preferences";
import { PAGE_STYLES, type PageStyle, DEFAULT_PAGE_STYLE, notebookPreferenceQueryOptions, savePageStyle } from "@/lib/notebook-preferences";
import { entriesQueryOptions } from "@/lib/entries";

export const Route = createFileRoute("/_authenticated/settings")({
  loader: ({ context }) => {
    const { data } = useQuery(notebookPreferenceQueryOptions);
    return data;
  },
  head: () => ({
    meta: [
      { title: "Settings — Lambent" },
      { name: "description", content: "Settings for Lambent" },
      { property: "og:title", content: "Settings — Lambent" },
      { property: "og:description", content: "Settings for Lambent" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [theme, setTheme] = useTheme();
  const [fontSize, setFontSize] = useFontSize();
  const [pageStyle, setPageStyleState] = useState<PageStyle>(DEFAULT_PAGE_STYLE);
  const [displayName, setDisplayName] = useState("");
  const [saveNameStatus, setSaveNameStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [exportStatus, setExportStatus] = useState<"idle" | "exporting">("idle");
  const [signOutConfirm, setSignOutConfirm] = useState(false);

  // Fetch user's page style preference
  useEffect(() => {
    const { data: preference } = useQuery(notebookPreferenceQueryOptions);
    if (preference?.page_style) {
      setPageStyleState(preference.page_style);
    }
  }, []);

  // Fetch display name from user metadata
  useEffect(() => {
    const metadataName =
      user.user_metadata["display_name"] ??
      user.user_metadata["full_name"] ??
      user.user_metadata["name"];
    if (typeof metadataName === "string" && metadataName.trim()) {
      setDisplayName(metadataName.trim());
    }
  }, [user]);

  const savePageStyleMutation = useMutation({
    mutationFn: savePageStyle,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notebook-preferences"] });
    },
    onError: () => {
      setPageStyleState(DEFAULT_PAGE_STYLE);
    },
  });

  const handlePageStyleChange = (style: PageStyle) => {
    setPageStyleState(style);
    savePageStyleMutation.mutate(style);
  };

  const handleSaveName = async () => {
    setSaveNameStatus("saving");
    try {
      const { error } = await supabase.auth.updateUser({
        data: { display_name: displayName.trim() },
      });
      if (error) throw error;
      setSaveNameStatus("saved");
      setTimeout(() => setSaveNameStatus("idle"), 2000);
    } catch {
      setSaveNameStatus("error");
      setTimeout(() => setSaveNameStatus("idle"), 2000);
    }
  };

  const handleExport = async () => {
    setExportStatus("exporting");
    try {
      const { data: entries } = await queryClient.fetchQuery({
        ...entriesQueryOptions,
      });
      if (entries.length === 0) return;
      const { entriesToText } = await import("@/lib/entries");
      const blob = new Blob([entriesToText(entries)], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `lambent-${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Ignore export errors
    } finally {
      setExportStatus("idle");
    }
  };

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { redirect: undefined }, replace: true });
  };

  const handleResetPassword = async () => {
    if (!user.email) return;
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email);
      if (error) throw error;
      toast.success("Password reset email sent.");
    } catch {
      toast.error("Could not send the password reset email.");
    }
  };

  const themeChips: { value: ThemeChoice; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "Match phone", icon: Monitor },
  ];

  const pageStyleChips: { value: PageStyle; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: "academic", label: "Academic", icon: TextQuote },
    { value: "vintage", label: "Vintage", icon: Type },
    { value: "old-fashioned", label: "Old fashioned", icon: Feather },
  ];

  const fontSizeChips: { value: FontSizeChoice; label: string }[] = [
    { value: "small", label: "Small" },
    { value: "medium", label: "Medium" },
    { value: "large", label: "Large" },
  ];

  const fontSizePreviewText = {
    small: "The quick brown fox",
    medium: "The quick brown fox",
    large: "The quick brown fox",
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4">
          <Link to="/" className="flex items-center gap-2 text-foreground">
            <Feather className="h-5 w-5 text-primary" />
            <span className="font-serif text-2xl font-medium tracking-tight">Lambent</span>
          </Link>
          <span className="hidden sm:block text-xs text-muted-foreground">{user.email}</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 pb-20 sm:pb-0 sm:py-10">
        <h1 className="text-3xl font-medium tracking-tight text-foreground mb-8">Settings</h1>

        {/* Appearance section */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-foreground">Appearance</h2>
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Theme">
            {themeChips.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                onClick={() => setTheme(value)}
                className={
                  theme === value
                    ? "rounded-full border border-primary/40 bg-accent px-3 py-1.5 text-xs font-medium text-foreground flex items-center gap-1.5"
                    : "rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/50 flex items-center gap-1.5"
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </section>

        <Separator className="my-6" />

        {/* Page style section */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-foreground">Page style</h2>
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Page style">
            {pageStyleChips.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={pageStyle === value}
                onClick={() => handlePageStyleChange(value)}
                className={
                  pageStyle === value
                    ? "rounded-full border border-primary/40 bg-accent px-3 py-1.5 text-xs font-medium text-foreground flex items-center gap-1.5"
                    : "rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/50 flex items-center gap-1.5"
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </section>

        <Separator className="my-6" />

        {/* Text size section */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-foreground">Text size</h2>
          </div>
          <div className="flex flex-wrap gap-2 mb-4" role="radiogroup" aria-label="Text size">
            {fontSizeChips.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={fontSize === value}
                onClick={() => setFontSize(value)}
                className={
                  fontSize === value
                    ? "rounded-full border border-primary/40 bg-accent px-3 py-1.5 text-xs font-medium text-foreground"
                    : "rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                }
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className={`rounded-lg border border-border/80 bg-card p-4 font-reading transition-all duration-200 ${
              fontSize === "small" ? "text-sm" : fontSize === "medium" ? "text-base" : "text-lg"
            }`}
            aria-live="polite"
          >
            {fontSizePreviewText[fontSize]}
          </div>
        </section>

        <Separator className="my-6" />

        {/* Your name section */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-foreground">Your name</h2>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <Label htmlFor="display-name" className="text-sm font-medium text-foreground w-20">
                Name
              </Label>
              <Input
                id="display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="flex-1"
              />
            </div>
            <Button
              size="sm"
              variant={saveNameStatus === "saved" ? "secondary" : "default"}
              onClick={handleSaveName}
              disabled={saveNameStatus === "saving" || displayName.trim() === ""}
              className="w-fit"
            >
              {saveNameStatus === "saving" ? "Saving…" : saveNameStatus === "saved" ? "Saved" : "Save"}
            </Button>
          </div>
        </section>

        <Separator className="my-6" />

        {/* Your writing section */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-foreground">Your writing</h2>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <p className="text-sm text-muted-foreground">
              Download everything as a plain-text file.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={handleExport}
              disabled={exportStatus === "exporting"}
            >
              {exportStatus === "exporting" ? "Exporting…" : "Export all"}
            </Button>
          </div>
        </section>

        <Separator className="my-6" />

        {/* Account section */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-foreground">Account</h2>
          </div>

          {/* Password reset */}
          <div className="p-4 rounded-lg border border-border/50 bg-card">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <KeyRound className="h-5 w-5 text-muted-foreground shrink-0" />
                <div>
                  <p className="font-medium text-foreground">Password</p>
                  <p className="text-sm text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={handleResetPassword}>
                Email me a reset link
              </Button>
            </div>
          </div>

          <Separator className="my-6" />

          {/* Sign out */}
          <div className="p-4 rounded-lg border border-border/50 bg-card">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <LogOut className="h-5 w-5 text-muted-foreground shrink-0" />
                <div>
                  <p className="font-medium text-foreground">Sign out</p>
                  <p className="text-sm text-muted-foreground">
                    You'll need to sign in again to access your notebook.
                  </p>
                </div>
              </div>
              {signOutConfirm ? (
                <div className="flex gap-2">
                  <Button variant="destructive" size="sm" onClick={handleSignOut}>
                    Yes, sign out
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setSignOutConfirm(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setSignOutConfirm(true)}>
                  Sign out
                </Button>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
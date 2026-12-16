import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  DEFAULT_PAGE_STYLE,
  PAGE_STYLES,
  type PageStyle,
} from "@/lib/notebook-preferences";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useEffect } from "react";
import { LogOut, Feather } from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({
  loader: ({ context }) => {
    const { data } = useQuery({
      queryKey: ["notebook-preferences"],
      queryFn: async (): Promise<{ page_style: PageStyle }> => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return { page_style: DEFAULT_PAGE_STYLE };

        const { data, error } = await supabase
          .from("notebook_preferences")
          .select("user_id, page_style")
          .eq("user_id", user.id)
          .maybeSingle();
        if (error) throw error;
        return { page_style: data?.page_style as PageStyle ?? DEFAULT_PAGE_STYLE };
      },
    });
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
  const { data: preference } = useQuery({
    queryKey: ["notebook-preferences"],
    queryFn: async (): Promise<{ page_style: PageStyle }> => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return { page_style: DEFAULT_PAGE_STYLE };

      const { data, error } = await supabase
        .from("notebook_preferences")
        .select("user_id, page_style")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return { page_style: data?.page_style as PageStyle ?? DEFAULT_PAGE_STYLE };
    },
  });

  const [pageStyle, setPageStyle] = useState<PageStyle>(preference?.page_style ?? DEFAULT_PAGE_STYLE);

  const handlePageStyleChange = async (style: PageStyle) => {
    setPageStyle(style);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("notebook_preferences")
        .upsert({ user_id: user.id, page_style: style }, { onConflict: "user_id" })
        .select("user_id, page_style")
        .single();
      if (error) throw error;
    } catch (err) {
      setPageStyle(preference?.page_style ?? DEFAULT_PAGE_STYLE);
    }
  };

  return (
    <div className="min-h-screen bg-background px-5 py-10">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-3">
          <Link to="/" className="flex items-center gap-2 text-foreground">
            <Feather className="h-5 w-5 text-primary" />
            <span className="font-serif text-2xl font-medium tracking-tight">Lambent</span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Sign out"
            onClick={() => supabase.auth.signOut()}
          >
            <LogOut className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-10">
        <div className="space-y-8">
          {/* Page style section */}
          <div>
            <p className="text-xs uppercase text-muted-foreground">Page style</p>
            <div className="mt-2 space-y-2">
              {PAGE_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => handlePageStyleChange(style)}
                  className={
                    pageStyle === style
                      ? "rounded-full border border-primary/40 bg-accent px-3 py-1.5 text-xs font-medium text-foreground"
                      : "rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                  }
                  aria-pressed={pageStyle === style}
                >
                  {style === "academic"
                    ? "Academic"
                    : style === "vintage"
                    ? "Vintage"
                    : "Old-fashioned"}
                </button>
              ))}
            </div>
          </div>

           {/* Language section */}
          <div>
            <p className="text-xs uppercase text-muted-foreground">Language</p>
            <div className="mt-2 space-y-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                aria-label="Switch to English"
              >
                English
              </button>
              {/* Language options would go here - keeping it simple for now */}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
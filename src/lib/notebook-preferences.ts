import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const PAGE_STYLES = ["academic", "vintage", "old-fashioned"] as const;
export type PageStyle = (typeof PAGE_STYLES)[number];
export const DEFAULT_PAGE_STYLE: PageStyle = "academic";

export interface NotebookPreference {
  user_id?: string;
  page_style: PageStyle;
}

export const notebookPreferenceQueryOptions = queryOptions({
  queryKey: ["notebook-preferences"],
  queryFn: async (): Promise<NotebookPreference> => {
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

    return {
      user_id: user.id,
      page_style: (data?.page_style as PageStyle | undefined) ?? DEFAULT_PAGE_STYLE,
    };
  },
});

export async function savePageStyle(pageStyle: PageStyle): Promise<NotebookPreference> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Please sign in to save your page style.");

  const { data, error } = await supabase
    .from("notebook_preferences")
    .upsert(
      { user_id: user.id, page_style: pageStyle },
      { onConflict: "user_id" },
    )
    .select("user_id, page_style")
    .single();
  if (error) throw error;
  return data as NotebookPreference;
}

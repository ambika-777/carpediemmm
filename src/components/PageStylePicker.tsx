import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  DEFAULT_PAGE_STYLE,
  PAGE_STYLES,
  notebookPreferenceQueryOptions,
  savePageStyle,
  type PageStyle,
} from "@/lib/notebook-preferences";

const LABELS: Record<PageStyle, string> = {
  academic: "Academic",
  vintage: "Vintage",
  "old-fashioned": "Old-fashioned",
};

export function PageStylePicker() {
  const queryClient = useQueryClient();
  const { data } = useQuery(notebookPreferenceQueryOptions);
  const selected = data?.page_style ?? DEFAULT_PAGE_STYLE;

  const mutation = useMutation({
    mutationFn: savePageStyle,
    onSuccess: (preference) => {
      queryClient.setQueryData(notebookPreferenceQueryOptions.queryKey, preference);
    },
    onError: () => toast.error("Could not save your page style."),
  });

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Page style">
      <span className="mr-1 text-xs uppercase tracking-widest text-muted-foreground">
        Page style
      </span>
      {PAGE_STYLES.map((style) => (
        <button
          key={style}
          type="button"
          aria-pressed={selected === style}
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(style)}
          className={
            selected === style
              ? "rounded-full border border-primary/40 bg-accent px-3 py-1.5 text-xs font-medium text-foreground"
              : "rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          }
        >
          {LABELS[style]}
        </button>
      ))}
    </div>
  );
}

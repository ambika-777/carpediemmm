import { createFileRoute } from "@tanstack/react-router";
import { entriesQueryOptions } from "@/lib/entries";
import { EntryCollectionPage } from "@/components/EntryCollectionPage";

export const Route = createFileRoute("/_authenticated/journal")({
  loader: ({ context }) => context.queryClient.ensureQueryData(entriesQueryOptions),
  head: () => ({
    meta: [
      { title: "Journal — Quietleaf" },
      { name: "description", content: "Your finished journal entries, grouped by month." },
      { property: "og:title", content: "Journal — Quietleaf" },
      { property: "og:description", content: "Your finished journal entries, grouped by month." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <EntryCollectionPage type="journal" />,
});

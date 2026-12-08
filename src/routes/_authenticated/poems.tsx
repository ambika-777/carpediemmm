import { createFileRoute } from "@tanstack/react-router";
import { entriesQueryOptions } from "@/lib/entries";
import { EntryCollectionPage } from "@/components/EntryCollectionPage";

export const Route = createFileRoute("/_authenticated/poems")({
  loader: ({ context }) => context.queryClient.ensureQueryData(entriesQueryOptions),
  head: () => ({
    meta: [
      { title: "Poems — Quietleaf" },
      { name: "description", content: "Your finished poems, kept together in Quietleaf." },
      { property: "og:title", content: "Poems — Quietleaf" },
      { property: "og:description", content: "Your finished poems, kept together in Quietleaf." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <EntryCollectionPage type="poem" />,
});

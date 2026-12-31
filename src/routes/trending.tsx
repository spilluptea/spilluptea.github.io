import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Feed, PageTitle } from "@/components/Feed";

export const Route = createFileRoute("/trending")({
  head: () => ({
    meta: [
      { title: "Trending — Spill Up Tea" },
      { name: "description", content: "The hottest anonymous posts right now, ranked by reactions, comments and freshness." },
      { property: "og:title", content: "Trending — Spill Up Tea" },
      { property: "og:description", content: "The hottest anonymous posts right now." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell>
      <PageTitle emoji="🔥" title="Trending" sub="Most reacted & discussed, fresh first." />
      <Feed params={{ mode: "trending" }} />
    </AppShell>
  ),
});

import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Feed, PageTitle } from "@/components/Feed";

export const Route = createFileRoute("/_authenticated/saved")({
  head: () => ({
    meta: [
      { title: "Saved — Spill Up Tea" },
      { name: "description", content: "Posts you've saved on Spill Up Tea." },
      { property: "og:title", content: "Saved — Spill Up Tea" },
      { property: "og:description", content: "Your saved posts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell>
      <PageTitle emoji="🔖" title="Saved" sub="Only you can see this." />
      <Feed params={{ mode: "saved" }} empty={{ emoji: "📑", title: "Nothing saved", body: "Tap 📑 on any post to keep it here." }} />
    </AppShell>
  ),
});

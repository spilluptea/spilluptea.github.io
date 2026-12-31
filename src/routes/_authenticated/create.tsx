import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Composer } from "@/components/Composer";
import { PageTitle } from "@/components/Feed";

export const Route = createFileRoute("/_authenticated/create")({
  head: () => ({
    meta: [
      { title: "Spill something — Spill Up Tea" },
      { name: "description", content: "Post gossip, a confession, a joke, a story, a question or a poll." },
      { property: "og:title", content: "Spill something — Spill Up Tea" },
      { property: "og:description", content: "Create an anonymous post." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Create,
});

function Create() {
  const navigate = useNavigate();
  return (
    <AppShell>
      <PageTitle emoji="🫧" title="Spill something" sub="Anonymous by default. Toggle if you want credit." />
      <Composer onPosted={(id) => navigate({ to: "/post/$id", params: { id } })} />
    </AppShell>
  );
}

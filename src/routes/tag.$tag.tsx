import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Feed, PageTitle } from "@/components/Feed";

export const Route = createFileRoute("/tag/$tag")({
  head: ({ params }) => ({
    meta: [
      { title: `#${params.tag} — Spill Up Tea` },
      { name: "description", content: `Anonymous posts tagged #${params.tag} on Spill Up Tea.` },
      { property: "og:title", content: `#${params.tag} — Spill Up Tea` },
      { property: "og:description", content: `Anonymous posts tagged #${params.tag}.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Tag,
});

function Tag() {
  const { tag } = Route.useParams();
  return (
    <AppShell>
      <PageTitle emoji="#️⃣" title={`#${tag}`} />
      <Feed params={{ mode: "latest", hashtag: tag }} />
    </AppShell>
  );
}

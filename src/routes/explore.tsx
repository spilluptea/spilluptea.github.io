import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { Feed, PageTitle } from "@/components/Feed";
import { TYPE_META, type PostType } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/explore")({
  validateSearch: (s) => z.object({ q: z.string().optional(), type: z.string().optional() }).parse(s),
  head: () => ({
    meta: [
      { title: "Explore — Spill Up Tea" },
      { name: "description", content: "Browse anonymous confessions, gossip, jokes, stories and polls." },
      { property: "og:title", content: "Explore — Spill Up Tea" },
      { property: "og:description", content: "Browse anonymous confessions, gossip, jokes and polls." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Explore,
});

function Explore() {
  const { q, type } = Route.useSearch();
  const navigate = useNavigate({ from: "/explore" });
  const [text, setText] = useState(q ?? "");
  return (
    <AppShell>
      <PageTitle emoji="🧭" title="Explore" sub="Dig through the tea." />
      <form onSubmit={(e) => { e.preventDefault(); navigate({ search: { q: text || undefined, type } }); }} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search posts…" className="w-full rounded-full bg-card clay-in px-5 py-3 outline-none" />
        <button className="rounded-full bg-primary px-6 font-semibold text-primary-foreground clay-btn">Search</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => navigate({ search: { q, type: undefined } })} className={cn("rounded-full px-4 py-2 text-sm font-semibold", !type ? "bg-lav/60 clay-soft" : "bg-card clay-in text-muted-foreground")}>✨ All</button>
        {(Object.keys(TYPE_META) as PostType[]).map((t) => (
          <button key={t} onClick={() => navigate({ search: { q, type: t } })} className={cn("rounded-full px-4 py-2 text-sm font-semibold", type === t ? cn(TYPE_META[t].bg, "clay-soft") : "bg-card clay-in text-muted-foreground")}>
            {TYPE_META[t].emoji} {TYPE_META[t].label}
          </button>
        ))}
      </div>
      <Feed params={{ mode: "latest", search: q, type }} empty={{ emoji: "🔍", title: "No tea found", body: "Try a different search." }} />
    </AppShell>
  );
}

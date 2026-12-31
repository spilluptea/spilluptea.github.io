import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Composer } from "@/components/Composer";
import { Feed } from "@/components/Feed";
import { useAuth } from "@/lib/auth";
import { getMyCollege } from "@/lib/communities";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "Your feed — Spill Up Tea" },
      { name: "description", content: "Your Spill Up Tea feed: latest, trending and people you follow." },
      { property: "og:title", content: "Your feed — Spill Up Tea" },
      { property: "og:description", content: "Latest, trending and following." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const TABS = [
  { k: "latest", label: "🍳 Latest" },
  { k: "trending", label: "🔥 Trending" },
  { k: "following", label: "👯 Following" },
  { k: "college", label: "🎓 College" },
] as const;

function Home() {
  const [tab, setTab] = useState<(typeof TABS)[number]["k"]>("latest");
  const { user } = useAuth();
  const college = useQuery({
    queryKey: ["my-college", user?.id],
    enabled: !!user,
    queryFn: getMyCollege,
  });
  const visibleTabs = TABS.filter((item) => item.k !== "college" || !!college.data);

  return (
    <AppShell>
      <Composer />
      <div className="flex gap-2">
        {visibleTabs.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === t.k ? "bg-lav/70 clay-soft" : "bg-card clay-in text-muted-foreground")}>{t.label}</button>
        ))}
      </div>
      {user && !college.isLoading && !college.data && (
        <Link to="/college" className="block rounded-3xl bg-sky/40 p-4 text-sm font-semibold clay-soft">
          Choose a college to see its community feed. College association is self-reported and not verified.
        </Link>
      )}
      <Feed
        params={{ mode: tab }}
        empty={tab === "following" ? { emoji: "👯", title: "Nobody to follow yet", body: "Follow people from their profiles to see their public posts here." } : undefined}
      />
    </AppShell>
  );
}

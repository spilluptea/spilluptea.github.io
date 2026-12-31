import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { EmptyState, PageTitle } from "@/components/Feed";
import { useAuth } from "@/lib/auth";
import { joinCommunity, listColleges, listCommunities, setMyCollege, type College, type CommunitySummary } from "@/lib/communities";
import { COLOR_BG, fmt } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/communities")({
  head: () => ({
    meta: [
      { title: "Communities — Spill Up Tea" },
      { name: "description", content: "Find your people: join communities for coding, music, gaming, memes, relationships and more." },
      { property: "og:title", content: "Communities — Spill Up Tea" },
      { property: "og:description", content: "Spill it. Find your people." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommunitiesPage,
});

function CommunitiesPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "mine" | "colleges">("all");
  const { data, isLoading } = useQuery({
    queryKey: ["communities", tab, q, user?.id],
    enabled: tab !== "colleges",
    queryFn: () => listCommunities({ search: q.trim(), mine: tab === "mine" }),
  });
  const colleges = useQuery({
    queryKey: ["colleges", user?.id, q],
    enabled: tab === "colleges",
    queryFn: () => listColleges(q.trim()),
  });

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle emoji="🫂" title="Communities" sub="Find your people." />
        {user && <Link to="/communities/new" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground clay-btn">+ New community</Link>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-1 items-center gap-2 rounded-full bg-card clay-in px-4 py-2.5 text-sm">
          <span>🔍</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search communities…" className="w-full bg-transparent font-medium outline-none placeholder:text-muted-foreground" />
        </div>
        {(["all", ...(user ? ["mine" as const] : []), "colleges"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === t ? "bg-lav/70 clay-soft" : "bg-card clay-in text-muted-foreground")}>
            {t === "all" ? "Discover" : t === "mine" ? "Joined" : "Colleges"}
          </button>
        ))}
      </div>
      {tab === "colleges" ? colleges.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-3xl bg-card clay" />)}</div>
      ) : colleges.error ? (
        <EmptyState emoji="🫠" title="Couldn't load colleges" body="Try refreshing in a moment." />
      ) : !colleges.data?.length ? (
        <div className="space-y-3">
          <EmptyState emoji="🎓" title="No colleges found" body={q ? "Try another search, or add the first listing." : "Search for your college to add it to Spill Up Tea."} />
          <Link to={user ? "/college" : "/auth"} className="block rounded-full bg-primary px-5 py-3 text-center text-sm font-semibold text-primary-foreground clay-btn">
            Search or add a college
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">{colleges.data.map((college) => <CollegeCard key={college.id} college={college} />)}</div>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-3xl bg-card clay" />)}</div>
      ) : !data?.length ? (
        <EmptyState emoji="🫥" title={tab === "mine" ? "You haven't joined any yet" : "No communities found"} body={tab === "mine" ? "Discover one you like and hit Join." : "Try another search, or start one yourself."} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">{data.map((c) => <CommunityCard key={c.id} c={c} />)}</div>
      )}
    </AppShell>
  );
}

function CollegeCard({ college }: { college: College }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const select = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) return navigate({ to: "/auth" });
    if (college.is_my_college) {
      return navigate({ to: "/c/$slug", params: { slug: college.community_slug } });
    }
    try {
      await setMyCollege(college.id);
      await qc.invalidateQueries({ queryKey: ["colleges"] });
      await qc.invalidateQueries({ queryKey: ["my-college", user.id] });
      await qc.invalidateQueries({ queryKey: ["me", user.id] });
      await qc.invalidateQueries({ queryKey: ["posts"] });
      await qc.invalidateQueries({ queryKey: ["community"] });
      toast(`Selected ${college.name} 🎓`);
      navigate({ to: "/c/$slug", params: { slug: college.community_slug } });
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <article className="flex gap-4 rounded-3xl bg-card p-5 clay">
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-sky/60 text-2xl clay-soft">🎓</span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{college.name}</p>
        <p className="text-xs text-muted-foreground">{fmt(college.members ?? 0)} members</p>
        <p className="mt-1 text-xs text-muted-foreground">Self-reported · not verified</p>
      </div>
      <button onClick={select} className="self-start rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground clay-btn">
        {college.is_my_college ? "Open" : "Select"}
      </button>
    </article>
  );
}

function CommunityCard({ c }: { c: CommunitySummary }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const join = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) return toast("Log in to join");
    try { await joinCommunity(c.id, user.id); toast(`Joined c/${c.slug} 🫂`); qc.invalidateQueries({ queryKey: ["communities"] }); }
    catch (err) { toast.error((err as Error).message); }
  };
  return (
    <Link to="/c/$slug" params={{ slug: c.slug }} className="flex gap-4 rounded-3xl bg-card clay p-5 transition hover:-translate-y-0.5">
      <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl text-2xl clay-soft", COLOR_BG[c.color] ?? "bg-lav/60")}>{c.emoji}</span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">c/{c.slug}</p>
        <p className="text-xs text-muted-foreground">{fmt(c.members)} members</p>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
      </div>
      {c.my_role ? (
        <span className="self-start rounded-full bg-mint/60 px-3 py-1 text-xs font-bold clay-soft">Joined</span>
      ) : (
        <button onClick={join} className="self-start rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground clay-btn">Join</button>
      )}
    </Link>
  );
}

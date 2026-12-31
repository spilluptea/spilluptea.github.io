import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { currentUserIsAdmin } from "@/lib/admin";
import { COLOR_BG } from "@/lib/posts";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/home", label: "Home", emoji: "🏠" },
  { to: "/explore", label: "Explore", emoji: "🧭" },
  { to: "/communities", label: "Communities", emoji: "🫂" },
  { to: "/create", label: "Create", emoji: "🫧" },
  { to: "/trending", label: "Trending", emoji: "🔥" },
  { to: "/notifications", label: "Notifications", emoji: "🔔" },
  { to: "/messages", label: "Messages", emoji: "💌" },
  { to: "/saved", label: "Saved", emoji: "🔖" },
] as const;

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <span className="grid size-9 place-items-center rounded-full bg-pink clay-soft text-lg">🫧</span>
      <span className="text-xl font-bold tracking-tight">Spill Up Tea</span>
    </Link>
  );
}

export function TrendingRail() {
  const { data } = useQuery({
    queryKey: ["trending-tags"],
    queryFn: async () => (await supabase.rpc("trending_hashtags", { _limit: 6 })).data ?? [],
  });
  return (
    <div className="sticky top-24 space-y-4">
      <div className="rounded-3xl bg-card clay p-5">
        <p className="mb-3 text-sm font-bold">🔥 Spilling now</p>
        {data && data.length === 0 && <p className="text-xs text-muted-foreground">No tags yet. Start one with #something</p>}
        <ol className="space-y-3">
          {data?.map((t, i) => (
            <li key={t.tag}>
              <Link to="/tag/$tag" params={{ tag: t.tag }} className="flex gap-3 hover:opacity-70">
                <span className="text-lg font-bold text-deep">{i + 1}</span>
                <div>
                  <p className="text-sm font-semibold leading-tight">#{t.tag}</p>
                  <p className="text-xs text-muted-foreground">{t.uses} posts</p>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      <div className="rounded-3xl bg-lav/50 clay p-5 text-center">
        <div className="mx-auto mb-2 grid size-12 place-items-center rounded-full bg-card text-xl clay-soft">🫧</div>
        <p className="text-sm font-bold leading-snug">Spill tea, not hate.</p>
        <p className="mt-1 text-xs text-muted-foreground">No names, no numbers, no bullying. <Link to="/guidelines" className="underline">Guidelines</Link></p>
      </div>
    </div>
  );
}

export function AppShell({ children, rail = true }: { children: ReactNode; rail?: boolean }) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const { data: unread } = useQuery({
    queryKey: ["unread", user?.id],
    enabled: !!user,
    refetchInterval: 30000,
    queryFn: async () => {
      const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false);
      return count ?? 0;
    },
  });
  const { data: isAdmin } = useQuery({
    queryKey: ["admin-check", user?.id],
    enabled: !!user,
    queryFn: () => currentUserIsAdmin(user!.id),
    staleTime: 60_000,
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-3.5 lg:px-8">
          <Logo />
          <form
            onSubmit={(e) => { e.preventDefault(); if (q.trim()) navigate({ to: "/explore", search: { q: q.trim() } }); }}
            className="hidden w-72 items-center gap-2 rounded-full bg-card clay-in px-4 py-2 text-sm md:flex"
          >
            <span>🔍</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the tea…" className="w-full bg-transparent font-medium outline-none placeholder:text-muted-foreground" />
          </form>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Link to="/u/$username" params={{ username: profile?.username ?? "" }} className="hidden items-center gap-2 text-sm font-semibold sm:flex">
                  <span className={cn("grid size-8 place-items-center rounded-full clay-soft", COLOR_BG[profile?.avatar_color ?? "pink"])}>{profile?.avatar_emoji ?? "🫥"}</span>
                  @{profile?.username}
                </Link>
                <Link to="/create" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground clay-btn">+ Spill it</Link>
              </>
            ) : (
              <>
                <Link to="/auth" className="text-sm font-semibold text-muted-foreground hover:text-foreground">Log in</Link>
                <Link to="/auth" search={{ mode: "signup" }} className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground clay-btn">Join</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-6 px-5 py-6 pb-28 lg:px-8 lg:pb-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-24 space-y-3">
            <nav className="rounded-3xl bg-card clay p-3">
              {NAV.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-background"
                  activeProps={{ className: "!bg-lav/70 !text-foreground font-semibold clay-soft" }}
                >
                  {n.emoji} {n.label}
                  {n.to === "/notifications" && !!unread && <span className="ml-auto rounded-full bg-pink px-2 text-xs font-bold text-foreground">{unread}</span>}
                </Link>
              ))}
              {user && (
                <>
                  <Link to="/u/$username" params={{ username: profile?.username ?? "" }} className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-background">🫥 Profile</Link>
                  <Link to="/settings" className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-background" activeProps={{ className: "!bg-lav/70 !text-foreground" }}>⚙️ Settings</Link>
                  {isAdmin && (
                    <Link to="/admin" className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-muted-foreground hover:bg-background" activeProps={{ className: "!bg-lav/70 !text-foreground" }}>🛡️ Admin</Link>
                  )}
                </>
              )}
            </nav>
            <div className="rounded-3xl bg-card clay p-4 text-center">
              <div className="mx-auto mb-2 grid size-14 place-items-center rounded-full bg-mint/60 text-2xl clay-soft animate-bob">👻</div>
              <p className="text-sm font-semibold leading-snug">No names. No receipts.</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Anonymous posts never show who you are.</p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-6">{children}</main>

        {rail && <aside className="hidden w-64 shrink-0 xl:block"><TrendingRail /></aside>}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-card/90 px-4 py-2 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-md items-end justify-around text-xs font-semibold">
          <MobileLink to="/home" emoji="🏠" label="Home" />
          <MobileLink to="/communities" emoji="🫂" label="Groups" />
          <Link to="/create" className="flex flex-col items-center gap-1 text-muted-foreground">
            <span className="-mt-4 grid size-11 place-items-center rounded-full bg-primary text-primary-foreground clay-btn">🫧</span>Spill
          </Link>
          <MobileLink to="/notifications" emoji="🔔" label="Alerts" />
          {user ? (
            <Link to="/u/$username" params={{ username: profile?.username ?? "" }} className="flex flex-col items-center gap-1 text-muted-foreground">
              <span className="grid size-9 place-items-center rounded-full bg-background clay-in">🫥</span>You
            </Link>
          ) : (
            <MobileLink to="/auth" emoji="🫥" label="Join" />
          )}
        </div>
      </nav>
    </div>
  );
}

function MobileLink({ to, emoji, label }: { to: "/home" | "/communities" | "/notifications" | "/auth"; emoji: string; label: string }) {
  return (
    <Link to={to} className="flex flex-col items-center gap-1 text-muted-foreground" activeProps={{ className: "!text-foreground" }}>
      <span className="grid size-9 place-items-center rounded-full bg-background clay-in">{emoji}</span>
      {label}
    </Link>
  );
}

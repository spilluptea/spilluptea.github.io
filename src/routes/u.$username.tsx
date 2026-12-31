import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { EmptyState, Feed } from "@/components/Feed";
import { useAuth, type Profile } from "@/lib/auth";
import { COLOR_BG } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/u/$username")({
  head: ({ params }) => ({
    meta: [
      { title: `@${params.username} — Spill Up Tea` },
      { name: "description", content: `See @${params.username}'s public posts on Spill Up Tea.` },
      { property: "og:title", content: `@${params.username} on Spill Up Tea` },
      { property: "og:description", content: `Public posts from @${params.username}.` },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { username } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const profile = useQuery({
    queryKey: ["profile", username],
    queryFn: async () => ((await supabase.from("profiles").select("*").eq("username", username).maybeSingle()).data as Profile | null),
  });
  const stats = useQuery({
    queryKey: ["profile-stats", username, user?.id],
    queryFn: async () => (await supabase.rpc("profile_stats", { _username: username })).data as { followers: number; following: number; posts: number; is_following: boolean } | null,
  });
  const p = profile.data;
  const isMe = user?.id === p?.id;

  const follow = async () => {
    if (!user) return navigate({ to: "/auth" });
    if (!p) return;
    const { error } = stats.data?.is_following
      ? await supabase.from("follows").delete().match({ follower_id: user.id, following_id: p.id })
      : await supabase.from("follows").insert({ follower_id: user.id, following_id: p.id });
    if (error) toast.error("Couldn't update");
    qc.invalidateQueries({ queryKey: ["profile-stats", username] });
  };
  const block = async () => {
    if (!user || !p || !confirm(`Block @${p.username}? You won't see their posts or get their messages.`)) return;
    await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: p.id });
    toast("Blocked");
    qc.invalidateQueries({ queryKey: ["posts"] });
  };

  if (profile.isLoading) return <AppShell><div className="h-48 animate-pulse rounded-[2rem] bg-card clay" /></AppShell>;
  if (!p) return <AppShell><EmptyState emoji="🫥" title="No one here" body="This user doesn't exist." /></AppShell>;

  return (
    <AppShell>
      <section className="relative overflow-hidden rounded-[2rem] bg-card clay p-8">
        <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-lav/50 clay-soft" />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className={cn("grid size-24 place-items-center rounded-full text-5xl clay", COLOR_BG[p.avatar_color])}>{p.avatar_emoji}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold tracking-tight">{p.display_name}</h1>
            <p className="text-muted-foreground">@{p.username}</p>
            {p.bio && <p className="mt-2 max-w-md">{p.bio}</p>}
            <div className="mt-3 flex gap-4 text-sm">
              <span><b>{stats.data?.posts ?? 0}</b> public posts</span>
              <span><b>{stats.data?.followers ?? 0}</b> followers</span>
              <span><b>{stats.data?.following ?? 0}</b> following</span>
            </div>
          </div>
          <div className="flex gap-2">
            {isMe ? (
              <Link to="/settings" className="rounded-full bg-card px-5 py-2.5 font-semibold clay-btn">Edit profile</Link>
            ) : (
              <>
                <button onClick={follow} className={cn("rounded-full px-5 py-2.5 font-semibold clay-btn", stats.data?.is_following ? "bg-card" : "bg-primary text-primary-foreground")}>{stats.data?.is_following ? "Following" : "Follow"}</button>
                {user && <Link to="/messages" search={{ to: p.username }} className="rounded-full bg-card px-4 py-2.5 font-semibold clay-btn">💌</Link>}
                {user && <button onClick={block} className="rounded-full bg-card px-4 py-2.5 font-semibold clay-btn" title="Block">🚫</button>}
              </>
            )}
          </div>
        </div>
      </section>
      {isMe && <p className="px-1 text-xs text-muted-foreground">Only you see your anonymous posts here. Everyone else sees just your public ones.</p>}
      <Feed params={{ mode: "latest", author: username }} empty={{ emoji: "🫧", title: "No public posts", body: isMe ? "Your spills will show here." : "They keep it anonymous 😏" }} />
    </AppShell>
  );
}

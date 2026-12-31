import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { EmptyState, PageTitle } from "@/components/Feed";
import { useAuth } from "@/lib/auth";
import { timeAgo } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Spill Up Tea" },
      { name: "description", content: "Reactions, comments and new followers." },
      { property: "og:title", content: "Notifications — Spill Up Tea" },
      { property: "og:description", content: "Your activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Notifs,
});

const ICON: Record<string, string> = { reaction: "🔥", comment: "💬", follow: "👯" };

function Notifs() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(60);
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!user) return;
    supabase.from("notifications").update({ is_read: true }).eq("is_read", false).then(() => qc.invalidateQueries({ queryKey: ["unread"] }));
    const ch = supabase
      .channel("notifs")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, () => qc.invalidateQueries({ queryKey: ["notifications"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  return (
    <AppShell>
      <PageTitle emoji="🔔" title="Notifications" />
      {isLoading ? null : !data?.length ? (
        <EmptyState emoji="🔕" title="All quiet" body="Reactions, comments and follows will pop up here." />
      ) : (
        <div className="space-y-3">
          {data.map((n) => {
            const actor = (n as unknown as { actor?: { username: string; display_name: string } | null }).actor;
            const inner = (
              <div className={cn("flex items-center gap-3 rounded-3xl bg-card p-4 clay", !n.is_read && "ring-2 ring-lav")}>
                <span className="grid size-10 place-items-center rounded-full bg-sun/60 clay-soft">{ICON[n.kind] ?? "✨"}</span>
                <p className="flex-1 text-sm"><b>{actor ? `@${actor.username}` : n.kind === "comment" ? "Someone" : ""}</b> {n.body}</p>
                <span className="text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
              </div>
            );
            return n.post_id ? <Link key={n.id} to="/post/$id" params={{ id: n.post_id }} className="block">{inner}</Link>
              : actor ? <Link key={n.id} to="/u/$username" params={{ username: actor.username }} className="block">{inner}</Link>
              : <div key={n.id}>{inner}</div>;
          })}
        </div>
      )}
    </AppShell>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { EmptyState, PageTitle } from "@/components/Feed";
import { useAuth, type Profile } from "@/lib/auth";
import { COLOR_BG, timeAgo } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/messages")({
  validateSearch: (s) => z.object({ to: z.string().optional() }).parse(s),
  head: () => ({
    meta: [
      { title: "Messages — Spill Up Tea" },
      { name: "description", content: "Private messages on Spill Up Tea." },
      { property: "og:title", content: "Messages — Spill Up Tea" },
      { property: "og:description", content: "Private messages." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Messages,
});

type Msg = { id: string; sender_id: string; recipient_id: string; content: string; created_at: string };

function Messages() {
  const { to } = Route.useSearch();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate({ from: "/messages" });
  const [text, setText] = useState("");
  const [lookup, setLookup] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const all = useQuery({
    queryKey: ["messages", user?.id],
    enabled: !!user,
    queryFn: async () => ((await supabase.from("messages").select("*").order("created_at", { ascending: true }).limit(500)).data as Msg[]) ?? [],
  });
  const otherIds = Array.from(new Set((all.data ?? []).map((m) => (m.sender_id === user?.id ? m.recipient_id : m.sender_id))));
  const people = useQuery({
    queryKey: ["dm-people", otherIds.join(","), to],
    enabled: !!user,
    queryFn: async () => {
      let q = supabase.from("profiles").select("*");
      q = to ? q.or(`id.in.(${otherIds.join(",") || "00000000-0000-0000-0000-000000000000"}),username.eq.${to}`) : q.in("id", otherIds.length ? otherIds : ["00000000-0000-0000-0000-000000000000"]);
      return ((await q).data as Profile[]) ?? [];
    },
  });
  const active = people.data?.find((p) => p.username === to);
  const thread = (all.data ?? []).filter((m) => active && (m.sender_id === active.id || m.recipient_id === active.id));

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("dm")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => qc.invalidateQueries({ queryKey: ["messages"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thread.length]);

  const send = async () => {
    if (!user || !active || !text.trim()) return;
    const { error } = await supabase.from("messages").insert({ sender_id: user.id, recipient_id: active.id, content: text.trim().slice(0, 1000) });
    if (error) return toast.error("Couldn't send (you may be blocked)");
    setText("");
    qc.invalidateQueries({ queryKey: ["messages"] });
  };

  return (
    <AppShell rail={false}>
      <PageTitle emoji="💌" title="Messages" sub="Private DMs between accounts." />
      <div className="grid gap-4 md:grid-cols-[260px_1fr]">
        <div className="space-y-2 rounded-[1.75rem] bg-card clay p-3">
          <form onSubmit={(e) => { e.preventDefault(); if (lookup.trim()) navigate({ search: { to: lookup.trim().replace("@", "").toLowerCase() } }); }}>
            <input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="New DM: @username" className="w-full rounded-full bg-background clay-in px-4 py-2 text-sm outline-none" />
          </form>
          {people.data?.filter((p) => p.id !== user?.id).map((p) => (
            <Link key={p.id} to="/messages" search={{ to: p.username }} className={cn("flex items-center gap-3 rounded-2xl p-2", to === p.username ? "bg-lav/60 clay-soft" : "hover:bg-background")}>
              <span className={cn("grid size-9 place-items-center rounded-full", COLOR_BG[p.avatar_color])}>{p.avatar_emoji}</span>
              <span className="truncate text-sm font-semibold">{p.display_name}</span>
            </Link>
          ))}
          {!people.data?.length && <p className="p-2 text-xs text-muted-foreground">No conversations yet.</p>}
        </div>
        <div className="flex min-h-[60vh] flex-col rounded-[1.75rem] bg-card clay p-4">
          {!active ? (
            <EmptyState emoji="💌" title={to ? "User not found" : "Pick a chat"} body="Start one by typing a @username." />
          ) : (
            <>
              <Link to="/u/$username" params={{ username: active.username }} className="mb-3 font-bold">{active.avatar_emoji} {active.display_name} <span className="font-normal text-muted-foreground">@{active.username}</span></Link>
              <div className="flex-1 space-y-2 overflow-y-auto">
                {thread.map((m) => (
                  <div key={m.id} className={cn("max-w-[75%] rounded-3xl px-4 py-2 text-sm", m.sender_id === user?.id ? "ml-auto bg-lav/70 clay-soft" : "bg-background clay-in")}>
                    {m.content}
                    <div className="text-[10px] text-muted-foreground">{timeAgo(m.created_at)}</div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>
              <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-3 flex gap-2">
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something…" className="w-full rounded-full bg-background clay-in px-4 py-3 outline-none" />
                <button className="rounded-full bg-primary px-5 font-semibold text-primary-foreground clay-btn">Send</button>
              </form>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}

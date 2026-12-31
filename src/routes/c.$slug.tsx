import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Composer } from "@/components/Composer";
import { EmptyState, Feed } from "@/components/Feed";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { getCommunity, joinCommunity, leaveCommunity, setMyCollege, type Community } from "@/lib/communities";
import { COLOR_BG, fmt } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/c/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `c/${params.slug} — Spill Up Tea` },
      { name: "description", content: `Posts, members and rules of the c/${params.slug} community on Spill Up Tea.` },
      { property: "og:title", content: `c/${params.slug} on Spill Up Tea` },
      { property: "og:description", content: `Join c/${params.slug} and find your people.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommunityPage,
});

function CommunityPage() {
  const { slug } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"latest" | "popular" | "members" | "about">("latest");
  const { data: c, isLoading } = useQuery({ queryKey: ["community", slug, user?.id], queryFn: () => getCommunity(slug) });

  if (isLoading) return <AppShell><div className="h-48 animate-pulse rounded-[2rem] bg-card clay" /></AppShell>;
  if (!c) return <AppShell><EmptyState emoji="🫥" title="Community not found" body="It may be private or no longer exists." /></AppShell>;

  const refresh = () => { qc.invalidateQueries({ queryKey: ["community", slug] }); qc.invalidateQueries({ queryKey: ["communities"] }); };
  const toggle = async () => {
    if (!user) return toast("Log in to join");
    try {
      if (c.kind === "college") {
        if (c.my_role) { await setMyCollege(null); toast(`Left c/${c.slug}`); }
        else if (c.college_id) { await setMyCollege(c.college_id); toast(`Selected ${c.name} 🎓`); }
      } else if (c.my_role) { await leaveCommunity(c.id, user.id); toast(`Left c/${c.slug}`); }
      else { await joinCommunity(c.id, user.id); toast(`Joined c/${c.slug} 🫂`); }
      qc.invalidateQueries({ queryKey: ["my-college", user.id] });
      qc.invalidateQueries({ queryKey: ["me", user.id] });
      qc.invalidateQueries({ queryKey: ["posts"] });
      refresh();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <AppShell>
      <section className="relative overflow-hidden rounded-[2rem] bg-card clay p-7">
        <div className={cn("pointer-events-none absolute -right-10 -top-10 size-40 rounded-full clay-soft", COLOR_BG[c.color])} />
        <div className="relative flex flex-wrap items-start gap-5">
          <span className={cn("grid size-20 place-items-center rounded-3xl text-4xl clay-soft", COLOR_BG[c.color])}>{c.emoji}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold tracking-tight">c/{c.slug}</h1>
            <p className="text-sm font-semibold text-muted-foreground">{c.name} · {fmt(c.members)} members{c.my_role && c.my_role !== "member" ? ` · you're ${c.my_role}` : ""}</p>
            <p className="mt-2 max-w-xl text-muted-foreground">{c.description}</p>
            {c.kind === "college" && <p className="mt-2 text-xs font-semibold text-muted-foreground">Self-reported college association · not verified</p>}
          </div>
          {c.my_role !== "owner" && (
            <button onClick={toggle} className={cn("rounded-full px-6 py-2.5 font-semibold clay-btn", c.my_role ? "bg-card" : "bg-primary text-primary-foreground")}>
              {c.my_role ? "Leave" : "Join"}
            </button>
          )}
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {(["latest", "popular", "members", "about"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn("rounded-full px-4 py-2 text-sm font-semibold capitalize", tab === t ? "bg-lav/70 clay-soft" : "bg-card clay-in text-muted-foreground")}>{t}</button>
        ))}
      </div>

      {(tab === "latest" || tab === "popular") && (
        <>
          {c.my_role ? <Composer communityId={c.id} /> : user ? null : (
            <div className="rounded-3xl bg-card clay p-5 text-sm">
              <Link to="/auth" className="font-semibold underline">Log in</Link> and join to post here.
            </div>
          )}
          <Feed params={{ mode: tab === "popular" ? "popular" : "latest", community: c.slug }} empty={{ emoji: "🫖", title: "No tea here yet", body: "Be the first to spill in this community." }} />
        </>
      )}
      {tab === "members" && <Members c={c} onChange={refresh} />}
      {tab === "about" && <About c={c} onChange={refresh} />}
    </AppShell>
  );
}

function Members({ c, onChange }: { c: Community; onChange: () => void }) {
  const isOwner = c.my_role === "owner";
  const isMod = isOwner || c.my_role === "moderator";
  const setRole = async (userId: string, role: "moderator" | "member") => {
    const { error } = await supabase.from("community_members").update({ role }).eq("community_id", c.id).eq("user_id", userId);
    if (error) return toast.error(error.message);
    toast(role === "moderator" ? "Moderator appointed" : "Moderator removed"); onChange();
  };
  const remove = async (userId: string) => {
    const { error } = await supabase.from("community_members").delete().eq("community_id", c.id).eq("user_id", userId);
    if (error) return toast.error(error.message);
    toast("Member removed"); onChange();
  };
  return (
    <div className="space-y-2 rounded-3xl bg-card clay p-4">
      {c.member_list.map((m) => (
        <div key={m.user_id} className="flex items-center gap-3 rounded-2xl p-2">
          <span className={cn("grid size-10 place-items-center rounded-full clay-soft", COLOR_BG[m.color] ?? "bg-pink/60")}>{m.emoji}</span>
          <Link to="/u/$username" params={{ username: m.username }} className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{m.display_name}</p>
            <p className="text-xs text-muted-foreground">@{m.username}</p>
          </Link>
          {m.role !== "member" && <span className="rounded-full bg-sun/60 px-3 py-1 text-xs font-bold capitalize clay-soft">{m.role}</span>}
          {isOwner && m.role !== "owner" && (
            <button onClick={() => setRole(m.user_id, m.role === "moderator" ? "member" : "moderator")} className="rounded-full bg-card clay-in px-3 py-1 text-xs font-semibold">
              {m.role === "moderator" ? "Remove mod" : "Make mod"}
            </button>
          )}
          {isMod && m.role === "member" && (
            <button onClick={() => remove(m.user_id)} className="rounded-full bg-card clay-in px-3 py-1 text-xs font-semibold">Remove</button>
          )}
        </div>
      ))}
    </div>
  );
}

function About({ c, onChange }: { c: Community; onChange: () => void }) {
  const isOwner = c.my_role === "owner";
  const [desc, setDesc] = useState(c.description);
  const [rule, setRule] = useState("");
  const save = async () => {
    const { error } = await supabase.from("communities").update({ description: desc.trim().slice(0, 300) }).eq("id", c.id);
    if (error) return toast.error(error.message);
    toast("Saved"); onChange();
  };
  const addRule = async () => {
    if (!rule.trim()) return;
    const { error } = await supabase.from("community_rules").insert({ community_id: c.id, title: rule.trim().slice(0, 120), position: c.rules.length });
    if (error) return toast.error(error.message);
    setRule(""); onChange();
  };
  const delRule = async (id: string) => {
    const { error } = await supabase.from("community_rules").delete().eq("id", id);
    if (error) return toast.error(error.message);
    onChange();
  };
  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-card clay p-5">
        <p className="mb-2 font-bold">About</p>
        {isOwner ? (
          <>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} className="min-h-24 w-full resize-none rounded-2xl bg-background clay-in p-3 outline-none" />
            <button onClick={save} className="mt-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground clay-btn">Save</button>
          </>
        ) : <p className="text-sm text-muted-foreground">{c.description || "No description yet."}</p>}
        <p className="mt-3 text-xs text-muted-foreground">Created {new Date(c.created_at).toLocaleDateString()}</p>
      </div>
      <div className="rounded-3xl bg-card clay p-5">
        <p className="mb-2 font-bold">Rules</p>
        {c.rules.length === 0 && <p className="text-sm text-muted-foreground">Follow the site-wide <Link to="/guidelines" className="underline">guidelines</Link>.</p>}
        <ol className="space-y-2">
          {c.rules.map((r, i) => (
            <li key={r.id} className="flex items-center gap-2 text-sm"><span className="font-bold">{i + 1}.</span><span className="flex-1">{r.title}</span>
              {isOwner && <button onClick={() => delRule(r.id)} className="text-xs text-muted-foreground">✕</button>}</li>
          ))}
        </ol>
        {isOwner && (
          <div className="mt-3 flex gap-2">
            <input value={rule} onChange={(e) => setRule(e.target.value)} placeholder="Add a rule" className="flex-1 rounded-full bg-background clay-in px-4 py-2 text-sm outline-none" />
            <button onClick={addRule} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground clay-btn">Add</button>
          </div>
        )}
      </div>
    </div>
  );
}

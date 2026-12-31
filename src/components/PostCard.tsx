import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, Fragment } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { COLOR_BG, REACTIONS, TYPE_META, fmt, timeAgo, type Post } from "@/lib/posts";
import { cn } from "@/lib/utils";
import { ReportDialog } from "./ReportDialog";

export function RichText({ text }: { text: string }) {
  const parts = text.split(/(#[A-Za-z0-9_]{2,30})/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("#") ? (
          <Link key={i} to="/tag/$tag" params={{ tag: p.slice(1).toLowerCase() }} className="text-deep underline-offset-2 hover:underline" onClick={(e) => e.stopPropagation()}>
            {p}
          </Link>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export function PostCard({ post, linkToDetail = true }: { post: Post; linkToDetail?: boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [local, setLocal] = useState(post);
  const [popped, setPopped] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const meta = TYPE_META[local.type];
  const p = local;

  const needAuth = () => {
    if (!user) { toast("Sign in to join the chaos 🫧"); navigate({ to: "/auth" }); return true; }
    return false;
  };

  const react = async (emoji: string) => {
    if (needAuth()) return;
    const had = p.my_reactions.includes(emoji);
    setPopped(emoji);
    setTimeout(() => setPopped(null), 400);
    setLocal({
      ...p,
      my_reactions: had ? p.my_reactions.filter((e) => e !== emoji) : [...p.my_reactions, emoji],
      reactions: { ...p.reactions, [emoji]: Math.max(0, (p.reactions[emoji] ?? 0) + (had ? -1 : 1)) },
    });
    const { error } = had
      ? await supabase.from("reactions").delete().match({ post_id: p.id, user_id: user!.id, emoji })
      : await supabase.from("reactions").insert({ post_id: p.id, user_id: user!.id, emoji });
    if (error) { toast.error("Couldn't react"); setLocal(p); }
  };

  const vote = async (optionId: string) => {
    if (needAuth() || p.my_vote) return;
    setLocal({ ...p, my_vote: optionId, poll_options: p.poll_options!.map((o) => (o.id === optionId ? { ...o, votes: o.votes + 1 } : o)) });
    const { error } = await supabase.from("poll_votes").insert({ post_id: p.id, option_id: optionId, user_id: user!.id });
    if (error) { toast.error("Vote failed"); setLocal(p); }
  };

  const toggleSave = async () => {
    if (needAuth()) return;
    setLocal({ ...p, is_saved: !p.is_saved });
    const { error } = p.is_saved
      ? await supabase.from("saved_posts").delete().match({ post_id: p.id, user_id: user!.id })
      : await supabase.from("saved_posts").insert({ post_id: p.id, user_id: user!.id });
    if (error) setLocal(p);
    else toast(p.is_saved ? "Removed from saved" : "Saved 🔖");
  };

  const share = async () => {
    const url = `${window.location.origin}/post/${p.id}`;
    try { await navigator.clipboard.writeText(url); toast("Link copied ✨"); } catch { toast(url); }
  };

  const del = async () => {
    if (!confirm("Delete this post forever?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", p.id);
    if (error) return toast.error("Couldn't delete");
    toast("Deleted");
    qc.invalidateQueries({ queryKey: ["posts"] });
  };

  const totalVotes = p.poll_options?.reduce((a, o) => a + o.votes, 0) ?? 0;
  const topReactions = REACTIONS.filter((e) => (p.reactions[e] ?? 0) > 0 || p.my_reactions.includes(e));

  return (
    <article className="animate-rise rounded-[1.75rem] bg-card clay p-5 md:p-6">
      <div className="flex items-center gap-3">
        {p.author_username ? (
          <Link to="/u/$username" params={{ username: p.author_username }} className={cn("grid size-11 place-items-center rounded-full text-xl clay-soft", COLOR_BG[p.author_color ?? "pink"])}>{p.author_emoji}</Link>
        ) : (
          <span className={cn("grid size-11 place-items-center rounded-full text-xl clay-soft", meta.bg)}>🫥</span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">
            {p.author_username ? <Link to="/u/$username" params={{ username: p.author_username }} className="hover:underline">{p.author_name}</Link> : p.author_name}
            <span className="font-medium text-muted-foreground"> · {timeAgo(p.created_at)}</span>
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {p.author_username ? `@${p.author_username}` : p.is_mine ? "Anonymous (only you know it's you)" : "Anonymous"}
            {p.community_slug && <> · <Link to="/c/$slug" params={{ slug: p.community_slug }} className="font-semibold text-foreground hover:underline">{p.community_emoji} c/{p.community_slug}</Link></>}
          </p>
        </div>
        <span className={cn("ml-auto shrink-0 rounded-full px-3 py-1 text-xs font-bold clay-soft", meta.bg)}>{meta.emoji} {meta.label}</span>
      </div>

      {linkToDetail ? (
        <Link to="/post/$id" params={{ id: p.id }} className="mt-4 block whitespace-pre-wrap break-words text-[1.25rem] font-semibold leading-snug md:text-[1.35rem]">
          <RichText text={p.content} />
        </Link>
      ) : (
        <p className="mt-4 whitespace-pre-wrap break-words text-[1.35rem] font-semibold leading-snug"><RichText text={p.content} /></p>
      )}

      {p.poll_options && (
        <div className="mt-4 space-y-2.5">
          {p.poll_options.map((o) => {
            const pct = totalVotes ? Math.round((o.votes / totalVotes) * 100) : 0;
            const mine = p.my_vote === o.id;
            return p.my_vote ? (
              <div key={o.id} className={cn("rounded-2xl px-4 py-3 text-sm", mine ? "bg-mint/50 font-semibold clay-soft" : "bg-card clay-in font-medium")}>
                <div className="flex items-center justify-between"><span>{o.label} {mine && "✓"}</span><span className="font-bold">{pct}%</span></div>
                <div className="mt-2 h-2 rounded-full bg-background/70"><div className="h-2 rounded-full bg-mint transition-all duration-700" style={{ width: `${pct}%` }} /></div>
              </div>
            ) : (
              <button key={o.id} onClick={() => vote(o.id)} className="flex w-full items-center justify-between rounded-2xl bg-card clay-in px-4 py-3 text-left text-sm font-medium transition hover:bg-mint/30">
                <span>{o.label}</span><span className="text-muted-foreground">vote</span>
              </button>
            );
          })}
          <p className="text-xs text-muted-foreground">{fmt(totalVotes)} votes</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {topReactions.map((e) => (
          <button key={e} onClick={() => react(e)} className={cn("flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold", p.my_reactions.includes(e) ? "bg-pink/50 clay-soft" : "bg-card clay-in text-muted-foreground")}>
            <span className={cn(popped === e && "animate-pop")}>{e}</span> {fmt(p.reactions[e] ?? 0)}
          </button>
        ))}
        <div className="relative">
          <button onClick={() => setShowPicker((s) => !s)} className="rounded-full bg-card clay-in px-4 py-2 text-sm font-medium text-muted-foreground" aria-label="Add reaction">＋😶</button>
          {showPicker && (
            <div className="absolute bottom-12 left-0 z-10 flex gap-1 rounded-full bg-card p-1.5 clay animate-rise">
              {REACTIONS.map((e) => (
                <button key={e} onClick={() => { react(e); setShowPicker(false); }} className="grid size-10 place-items-center rounded-full text-xl transition hover:scale-125 hover:bg-background">{e}</button>
              ))}
            </div>
          )}
        </div>
        <Link to="/post/$id" params={{ id: p.id }} className="flex items-center gap-1.5 rounded-full bg-card clay-in px-4 py-2 text-sm font-medium text-muted-foreground">💬 {fmt(p.comment_count)}</Link>
        <button onClick={share} className="rounded-full bg-card clay-in px-4 py-2 text-sm font-medium text-muted-foreground">↗ Share</button>
        <div className="ml-auto flex gap-1">
          <button onClick={toggleSave} title="Save" className="grid size-9 place-items-center rounded-full text-base hover:bg-background">{p.is_saved ? "🔖" : "📑"}</button>
          {(p.is_mine || p.can_moderate) && (
            <button onClick={del} title={p.is_mine ? "Delete" : "Remove (moderator)"} className="grid size-9 place-items-center rounded-full text-base hover:bg-background">🗑️</button>
          )}
          {!p.is_mine && (
            <button onClick={() => !needAuth() && setReportOpen(true)} title="Report" className="grid size-9 place-items-center rounded-full text-base hover:bg-background">🚩</button>
          )}
        </div>
      </div>
      <ReportDialog open={reportOpen} onOpenChange={setReportOpen} postId={p.id} />
    </article>
  );
}

export function PostSkeleton() {
  return (
    <div className="rounded-[1.75rem] bg-card clay p-6">
      <div className="flex items-center gap-3">
        <div className="size-11 animate-pulse rounded-full bg-muted" />
        <div className="h-3 w-32 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="mt-5 h-4 w-full animate-pulse rounded-full bg-muted" />
      <div className="mt-3 h-4 w-2/3 animate-pulse rounded-full bg-muted" />
    </div>
  );
}

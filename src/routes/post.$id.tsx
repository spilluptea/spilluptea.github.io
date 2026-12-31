import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/Feed";
import { PostCard, PostSkeleton, RichText } from "@/components/PostCard";
import { useAuth } from "@/lib/auth";
import { fetchPosts, timeAgo } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/post/$id")({
  head: () => ({
    meta: [
      { title: "Anonymous post — Spill Up Tea" },
      { name: "description", content: "Read and react to this anonymous post on Spill Up Tea." },
      { property: "og:title", content: "Someone spilled something on Spill Up Tea 👀" },
      { property: "og:description", content: "Read and react to this anonymous post." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PostPage,
});

type Comment = { id: string; content: string; created_at: string; is_mine: boolean; author_name: string; author_username: string | null; author_emoji: string | null; is_op: boolean };

function PostPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(true);
  const post = useQuery({ queryKey: ["posts", { postId: id }], queryFn: () => fetchPosts({ postId: id }) });
  const comments = useQuery({
    queryKey: ["comments", id],
    queryFn: async () => ((await supabase.rpc("get_comments", { _post_id: id })).data as unknown as Comment[]) ?? [],
  });

  const send = async () => {
    if (!user || !text.trim()) return;
    const { error } = await supabase.from("comments").insert({ post_id: id, author_id: user.id, content: text.trim().slice(0, 500), is_anonymous: anon });
    if (error) return toast.error(error.message);
    setText("");
    qc.invalidateQueries({ queryKey: ["comments", id] });
  };
  const del = async (cid: string) => {
    await supabase.from("comments").delete().eq("id", cid);
    qc.invalidateQueries({ queryKey: ["comments", id] });
  };

  return (
    <AppShell>
      <Link to="/home" className="text-sm font-semibold text-muted-foreground">← back</Link>
      {post.isLoading ? <PostSkeleton /> : post.data?.[0] ? <PostCard post={post.data[0]} linkToDetail={false} /> : <EmptyState emoji="🫥" title="Post not found" body="It may have been deleted." />}

      <section className="rounded-[1.75rem] bg-card clay p-5 md:p-6">
        <h2 className="font-bold">💬 Comments</h2>
        {user ? (
          <div className="mt-4 space-y-2">
            <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} placeholder="Add your two cents…" className="min-h-20 w-full resize-none rounded-2xl bg-background clay-in p-3 outline-none" />
            <div className="flex items-center gap-2">
              <button onClick={() => setAnon(!anon)} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold", anon ? "bg-mint/60 clay-soft" : "bg-card clay-in text-muted-foreground")}>{anon ? "🫥 Anonymous" : "🙋 As me"}</button>
              <button onClick={send} disabled={!text.trim()} className="ml-auto rounded-full bg-primary px-5 py-2 font-semibold text-primary-foreground clay-btn disabled:opacity-50">Reply</button>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground"><Link to="/auth" className="font-semibold underline">Sign in</Link> to comment.</p>
        )}
        <div className="mt-5 space-y-3">
          {comments.data?.length === 0 && <p className="text-sm text-muted-foreground">No comments yet. Add your two cents.</p>}
          {comments.data?.map((c) => (
            <div key={c.id} className="rounded-2xl bg-background/60 p-4 clay-in">
              <p className="text-sm font-bold">
                {c.author_emoji ?? "🫥"} {c.author_username ? <Link to="/u/$username" params={{ username: c.author_username }} className="hover:underline">{c.author_name}</Link> : c.author_name}
                {c.is_op && <span className="ml-2 rounded-full bg-sun/70 px-2 py-0.5 text-[10px] font-bold uppercase">OP</span>}
                <span className="font-medium text-muted-foreground"> · {timeAgo(c.created_at)}</span>
                {c.is_mine && <button onClick={() => del(c.id)} className="float-right text-xs text-muted-foreground hover:text-destructive">delete</button>}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words"><RichText text={c.content} /></p>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

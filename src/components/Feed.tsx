import { useQuery } from "@tanstack/react-query";
import { fetchPosts, type FeedParams } from "@/lib/posts";
import { PostCard, PostSkeleton } from "./PostCard";

export function Feed({ params, empty }: { params: FeedParams; empty?: { emoji: string; title: string; body: string } }) {
  const { data, isLoading, error } = useQuery({ queryKey: ["posts", params], queryFn: () => fetchPosts(params) });

  if (isLoading) return <div className="space-y-5"><PostSkeleton /><PostSkeleton /><PostSkeleton /></div>;
  if (error) return <EmptyState emoji="🫠" title="The tea spilled everywhere" body="Couldn't load posts. Try refreshing." />;
  if (!data?.length) return <EmptyState {...(empty ?? { emoji: "🦗", title: "It's quiet… too quiet", body: "Nothing here yet. Be the first to spill." })} />;
  return <div className="space-y-5">{data.map((p) => <PostCard key={p.id} post={p} />)}</div>;
}

export function EmptyState({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  return (
    <div className="rounded-[1.75rem] bg-card clay p-10 text-center">
      <div className="mx-auto mb-3 grid size-16 place-items-center rounded-full bg-sun/60 text-3xl clay-soft animate-bob">{emoji}</div>
      <p className="text-lg font-bold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

export function PageTitle({ emoji, title, sub }: { emoji: string; title: string; sub?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-12 place-items-center rounded-full bg-card text-2xl clay-soft">{emoji}</span>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

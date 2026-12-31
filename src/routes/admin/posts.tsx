import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { EmptyState, PageTitle } from "@/components/Feed";
import { deleteAdminPost, loadPosts } from "@/lib/admin";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/posts")({
  component: AdminPostsPage,
});

function AdminPostsPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-posts", search],
    queryFn: () => loadPosts(search),
  });

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this post through the existing admin authorization path?")) return;
    try {
      await deleteAdminPost(id);
      toast.success("Post deleted");
      await refetch();
    } catch {
      toast.error("Couldn't delete the post");
    }
  };

  if (isLoading) return <div className="space-y-4"><div className="h-24 animate-pulse rounded-[2rem] bg-card clay" /><div className="h-96 animate-pulse rounded-[2rem] bg-card clay" /></div>;
  if (error) return <EmptyState emoji="🫠" title="Posts unavailable" body="The moderation queue couldn't be fetched." />;

  return (
    <div className="space-y-6">
      <PageTitle emoji="📝" title="Posts" sub="Review and remove content through the existing database permissions." />

      <div className="rounded-[1.75rem] bg-card clay p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search post content…"
          className="w-full rounded-full bg-background px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>

      {!data?.length ? (
        <EmptyState emoji="🪶" title="No posts match" body={search ? "Try a different search term." : "No posts have been created yet."} />
      ) : (
        <div className="space-y-3">
          {data.map((post) => (
            <div key={post.id} className="rounded-[1.75rem] bg-card clay p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="rounded-full bg-background px-2 py-1">{post.type}</span>
                    <span>{new Date(post.created_at).toLocaleString()}</span>
                    <span>By {post.author_name}{post.author_username ? ` (@${post.author_username})` : ""}</span>
                    {post.community_name && <span>in {post.community_name}</span>}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-base font-medium leading-7">{post.content}</p>
                  {post.community_slug && <p className="mt-2 text-xs text-muted-foreground">/{post.community_slug}</p>}
                </div>
                <div className="flex flex-wrap gap-2 md:flex-col">
                  {post.id && <Link to="/post/$id" params={{ id: post.id }} className="rounded-full bg-background px-3 py-2 text-xs font-semibold hover:bg-background/80">Open</Link>}
                  <button type="button" onClick={() => handleDelete(post.id)} className="rounded-full bg-pink/50 px-3 py-2 text-xs font-semibold">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

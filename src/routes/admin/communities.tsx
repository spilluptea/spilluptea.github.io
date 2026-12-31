import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageTitle } from "@/components/Feed";
import { loadCommunities } from "@/lib/admin";

export const Route = createFileRoute("/admin/communities")({
  component: AdminCommunitiesPage,
});

function AdminCommunitiesPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-communities"],
    queryFn: loadCommunities,
  });

  if (isLoading) return <div className="space-y-4"><div className="h-24 animate-pulse rounded-[2rem] bg-card clay" /><div className="h-96 animate-pulse rounded-[2rem] bg-card clay" /></div>;
  if (error) return <EmptyState emoji="🫠" title="Communities unavailable" body="The community list couldn't be fetched." />;

  return (
    <div className="space-y-6">
      <PageTitle emoji="🫂" title="Communities" sub="Review community metadata without altering owner or moderator permissions." />

      {!data?.length ? (
        <EmptyState emoji="🧣" title="No communities yet" body="Create a community and it will appear here." />
      ) : (
        <div className="space-y-3">
          {data.map((community) => (
            <div key={community.id} className="rounded-[1.75rem] bg-card clay p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-lg font-bold">{community.name}</p>
                  <p className="text-sm text-muted-foreground">/{community.slug} · {community.kind}</p>
                  {community.description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{community.description}</p>}
                </div>
                <div className="shrink-0 text-xs text-muted-foreground sm:text-right">
                  <p>{community.members} members</p>
                  <p className="mt-1">Created {new Date(community.created_at).toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

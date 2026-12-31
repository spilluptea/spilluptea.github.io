import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageTitle } from "@/components/Feed";
import { loadAdminOverview } from "@/lib/admin";

export const Route = createFileRoute("/admin/")({
  component: OverviewPage,
});

function OverviewPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: loadAdminOverview,
  });

  if (isLoading) {
    return <div className="space-y-4"><div className="h-36 animate-pulse rounded-[2rem] bg-card clay" /><div className="h-52 animate-pulse rounded-[2rem] bg-card clay" /></div>;
  }

  if (error || !data) {
    return <EmptyState emoji="🫠" title="Overview unavailable" body="The admin dashboard couldn't load the current counts." />;
  }

  const metrics = [
    { label: "Total users", value: data.users, emoji: "👥", tone: "bg-sky/40" },
    { label: "Total posts", value: data.posts, emoji: "📝", tone: "bg-mint/40" },
    { label: "Total communities", value: data.communities, emoji: "🫂", tone: "bg-lav/40" },
    { label: "Pending reports", value: data.pendingReports, emoji: "🚩", tone: "bg-pink/40" },
    { label: "Total colleges", value: data.colleges, emoji: "🎓", tone: "bg-sun/40" },
  ];

  return (
    <div className="space-y-6">
      <PageTitle emoji="📊" title="Admin overview" sub="Operational snapshot for the current Spill Up Tea instance." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map((metric) => (
          <div key={metric.label} className={`rounded-[1.75rem] ${metric.tone} clay p-5`}>
            <div className="mb-4 flex items-center justify-between">
              <span className="text-2xl">{metric.emoji}</span>
              <span className="rounded-full bg-card/60 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Live</span>
            </div>
            <p className="text-3xl font-black tracking-tight">{metric.value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{metric.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-[2rem] bg-card clay p-6">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-muted-foreground">What needs attention</p>
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl bg-background/80 p-4">
              <p className="text-sm font-semibold">Reports queue</p>
              <p className="mt-1 text-sm text-muted-foreground">{data.pendingReports} open report(s) are awaiting review.</p>
            </div>
            <div className="rounded-2xl bg-background/80 p-4">
              <p className="text-sm font-semibold">Content moderation</p>
              <p className="mt-1 text-sm text-muted-foreground">Use the reports, posts, and comments views to remove harmful or abusive content and keep the community safe.</p>
            </div>
            <div className="rounded-2xl bg-background/80 p-4">
              <p className="text-sm font-semibold">Platform health</p>
              <p className="mt-1 text-sm text-muted-foreground">The current app is running with the existing database-backed role system and privacy-safe moderation policies.</p>
            </div>
          </div>
        </div>

        <div className="rounded-[2rem] bg-card clay p-6">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-muted-foreground">Quick actions</p>
          <div className="mt-4 space-y-2">
            <Link to="/admin/reports" className="block rounded-2xl bg-background/80 px-4 py-3 text-sm font-semibold hover:bg-background">Review reports</Link>
            <Link to="/admin/posts" className="block rounded-2xl bg-background/80 px-4 py-3 text-sm font-semibold hover:bg-background">Moderate posts</Link>
            <Link to="/admin/comments" className="block rounded-2xl bg-background/80 px-4 py-3 text-sm font-semibold hover:bg-background">Review comments</Link>
            <Link to="/admin/communities" className="block rounded-2xl bg-background/80 px-4 py-3 text-sm font-semibold hover:bg-background">Check communities</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { EmptyState, PageTitle } from "@/components/Feed";
import { loadReports, updateReportStatus, deleteAdminPost, deleteAdminComment } from "@/lib/admin";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/reports")({
  component: ReportsPage,
});

const FILTERS = ["all", "open", "resolved", "dismissed"] as const;

type Filter = (typeof FILTERS)[number];

function ReportsPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-reports"],
    queryFn: loadReports,
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return filter === "all" ? data : data.filter((report) => report.status === filter);
  }, [data, filter]);

  if (isLoading) return <div className="space-y-4"><div className="h-36 animate-pulse rounded-[2rem] bg-card clay" /><div className="h-64 animate-pulse rounded-[2rem] bg-card clay" /></div>;
  if (error) return <EmptyState emoji="🫠" title="Reports couldn't load" body="There was a problem loading the moderation queue." />;
  if (!data?.length) return <EmptyState emoji="🚩" title="No reports yet" body="When content is reported, it will appear here." />;

  const updateStatus = async (id: string, status: "resolved" | "dismissed") => {
    try {
      await updateReportStatus(id, status);
      toast.success(status === "resolved" ? "Report resolved" : "Report dismissed");
      await refetch();
    } catch {
      toast.error("Couldn't update report");
    }
  };

  const handleDelete = async (report: { id: string; post_id: string | null; comment_id: string | null }) => {
    if (!confirm("Delete the reported content? This uses the existing admin authorization rules.")) return;

    try {
      if (report.post_id) {
        await deleteAdminPost(report.post_id);
      } else if (report.comment_id) {
        await deleteAdminComment(report.comment_id);
      }
      await updateReportStatus(report.id, "resolved");
      toast.success("Reported content removed");
      await refetch();
    } catch {
      toast.error("Couldn't remove reported content");
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle emoji="🚩" title="Reports" sub="Review and resolve reported content." />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={cn("rounded-full px-4 py-2 text-sm font-semibold", filter === item ? "bg-lav/70 clay-soft" : "bg-card clay-in text-muted-foreground")}
          >
            {item === "all" ? "All" : item.charAt(0).toUpperCase() + item.slice(1)}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((report) => (
          <div key={report.id} className="rounded-[1.75rem] bg-card clay p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn("rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.16em]", report.status === "open" ? "bg-pink/40 text-foreground" : report.status === "resolved" ? "bg-mint/40 text-foreground" : "bg-card clay-in text-muted-foreground")}>
                    {report.status}
                  </span>
                  <span className="text-sm font-semibold">{report.reason}</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Reporter: {report.reporter_username ? `@${report.reporter_username}` : "profile unavailable"} · {new Date(report.created_at).toLocaleString()}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                {report.target_post_id && (
                  <Link to="/post/$id" params={{ id: report.target_post_id }} className="rounded-full bg-background px-3 py-2 text-xs font-semibold hover:bg-background/80">Open target</Link>
                )}
                <button type="button" onClick={() => updateStatus(report.id, "resolved")} className="rounded-full bg-mint/60 px-3 py-2 text-xs font-semibold">Resolve</button>
                <button type="button" onClick={() => updateStatus(report.id, "dismissed")} className="rounded-full bg-card clay-in px-3 py-2 text-xs font-semibold">Dismiss</button>
                {(report.post_id || report.comment_id) && (
                  <button type="button" onClick={() => handleDelete(report)} className="rounded-full bg-pink/50 px-3 py-2 text-xs font-semibold">Delete content</button>
                )}
              </div>
            </div>

            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">{report.details || "No extra details were attached."}</p>

            {report.reported_post && (
              <div className="mt-4 rounded-2xl bg-background/80 p-4">
                <p className="text-xs font-semibold text-muted-foreground">
                  Reported post · {report.reported_post.type} · {report.reported_post.author_name}
                  {report.reported_post.community_name ? ` · ${report.reported_post.community_name}` : ""}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{report.reported_post.content}</p>
              </div>
            )}

            {report.reported_comment && (
              <div className="mt-3 rounded-2xl bg-background/80 p-4">
                <p className="text-xs font-semibold text-muted-foreground">Reported comment · {report.reported_comment.author_name}</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{report.reported_comment.content}</p>
              </div>
            )}

            {report.post_id && !report.reported_post && (
              <p className="mt-4 text-sm text-muted-foreground">This post is not available through the current content-read permissions.</p>
            )}
            {report.comment_id && !report.reported_comment && (
              <p className="mt-4 text-sm text-muted-foreground">This comment is not available through the current content-read permissions.</p>
            )}

            <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
              {report.post_id && <span className="rounded-full bg-background px-2 py-1">Post: {report.post_id}</span>}
              {report.comment_id && <span className="rounded-full bg-background px-2 py-1">Comment: {report.comment_id}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

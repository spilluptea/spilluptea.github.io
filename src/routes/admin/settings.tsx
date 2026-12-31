import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { loadUserRoleSummary } from "@/lib/admin";
import { EmptyState, PageTitle } from "@/components/Feed";

export const Route = createFileRoute("/admin/settings")({
  component: AdminSettingsPage,
});

function AdminSettingsPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-user-roles", user?.id],
    enabled: !!user,
    queryFn: () => loadUserRoleSummary(user!.id),
  });

  if (!user) return <EmptyState emoji="🫠" title="Sign in required" body="You need to be signed in to access admin settings." />;
  if (isLoading) return <div className="h-40 animate-pulse rounded-[2rem] bg-card clay" />;
  if (error) return <EmptyState emoji="🫠" title="Settings unavailable" body="The current admin role data couldn't be loaded." />;

  const roles = data?.map((row) => row.role) ?? [];

  return (
    <div className="space-y-6">
      <PageTitle emoji="⚙️" title="Settings" sub="Current admin account information and role summary." />

      <div className="rounded-[2rem] bg-card clay p-6">
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-background/80 px-4 py-3">
            <span className="text-muted-foreground">Account</span>
            <span className="font-semibold">{user.id}</span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-background/80 px-4 py-3">
            <span className="text-muted-foreground">Current roles</span>
            <span className="font-semibold">{roles.length ? roles.join(", ") : "none"}</span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-background/80 px-4 py-3">
            <span className="text-muted-foreground">Admin status</span>
            <span className="font-semibold">{roles.includes("admin") ? "Active" : "Not assigned"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

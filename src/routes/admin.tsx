import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Logo } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { currentUserIsAdmin } from "@/lib/admin";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { to: "/admin", label: "Overview", emoji: "📊" },
  { to: "/admin/reports", label: "Reports", emoji: "🚩" },
  { to: "/admin/posts", label: "Posts", emoji: "📝" },
  { to: "/admin/comments", label: "Comments", emoji: "💬" },
  { to: "/admin/users", label: "Users", emoji: "👥" },
  { to: "/admin/communities", label: "Communities", emoji: "🫂" },
  { to: "/admin/colleges", label: "Colleges", emoji: "🎓" },
  { to: "/admin/audit-logs", label: "Audit Logs", emoji: "🧾" },
  { to: "/admin/settings", label: "Settings", emoji: "⚙️" },
] as const;

export const Route = createFileRoute("/admin")({
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { mode: "login" } });
    }
    return { user: data.user };
  },
  component: AdminLayout,
});

function AdminLayout() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const adminQuery = useQuery({
    queryKey: ["admin-check", user?.id],
    enabled: !!user,
    queryFn: () => currentUserIsAdmin(user!.id),
    staleTime: 60_000,
  });

  if (!user || adminQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="rounded-[2rem] bg-card clay p-8 text-sm text-muted-foreground">Checking admin access…</div>
      </div>
    );
  }

  if (adminQuery.isError || !adminQuery.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md rounded-[2rem] bg-card clay p-8 text-center">
          <div className="text-5xl">🫠</div>
          <h1 className="mt-4 text-2xl font-bold">Unauthorized</h1>
          <p className="mt-2 text-sm text-muted-foreground">This admin area is restricted to users with the global admin role.</p>
          <Link to="/home" className="mt-6 inline-flex rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground clay-btn">Back to home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="rounded-full bg-card clay-in p-2 text-lg lg:hidden"
              aria-label="Toggle admin navigation"
            >
              ☰
            </button>
            <Logo />
          </div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Admin panel</div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px] gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-24 rounded-[2rem] bg-card clay p-3">
            <nav className="space-y-1">
              {ADMIN_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{ exact: true }}
                  activeProps={{ className: "bg-lav/70 text-foreground font-semibold clay-soft" }}
                  className={cn("flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-background")}
                >
                  <span>{item.emoji}</span>
                  <span>{item.label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 bg-background/80 p-4 backdrop-blur-sm lg:hidden">
            <div className="rounded-[2rem] bg-card clay p-3">
              <div className="mb-3 flex items-center justify-between px-2">
                <p className="text-sm font-bold">Navigation</p>
                <button type="button" onClick={() => setMobileOpen(false)} className="rounded-full bg-background px-3 py-1 text-sm">Close</button>
              </div>
              <nav className="space-y-1">
                {ADMIN_NAV.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    activeOptions={{ exact: true }}
                    activeProps={{ className: "bg-lav/70 text-foreground font-semibold clay-soft" }}
                    className={cn("flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-background")}
                  >
                    <span>{item.emoji}</span>
                    <span>{item.label}</span>
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

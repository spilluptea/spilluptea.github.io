import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { CollegePicker } from "@/components/CollegePicker";
import { PageTitle } from "@/components/Feed";
import { useAuth } from "@/lib/auth";
import { COLOR_BG } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Spill Up Tea" },
      { name: "description", content: "Edit your Spill Up Tea profile." },
      { property: "og:title", content: "Settings — Spill Up Tea" },
      { property: "og:description", content: "Edit your profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Settings,
});

const EMOJIS = ["🫥", "👻", "🐸", "🦝", "🐧", "🦙", "🥒", "🦉", "🍞", "🫧", "🌚", "🤡"];

function Settings() {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [f, setF] = useState({ display_name: "", bio: "", avatar_emoji: "🫥", avatar_color: "pink" });
  useEffect(() => { if (profile) setF({ display_name: profile.display_name, bio: profile.bio, avatar_emoji: profile.avatar_emoji, avatar_color: profile.avatar_color }); }, [profile]);

  const save = async () => {
    if (!user) return;
    if (!f.display_name.trim()) return toast.error("Display name required");
    const { error } = await supabase.from("profiles").update({ display_name: f.display_name.trim().slice(0, 40), bio: f.bio.slice(0, 160), avatar_emoji: f.avatar_emoji, avatar_color: f.avatar_color }).eq("id", user.id);
    if (error) return toast.error(error.message);
    toast("Saved ✨");
    qc.invalidateQueries({ queryKey: ["me"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
  };
  const logout = async () => { await supabase.auth.signOut(); navigate({ to: "/" }); };

  return (
    <AppShell>
      <PageTitle emoji="⚙️" title="Settings" />
      <section className="space-y-4 rounded-[1.75rem] bg-card clay p-6">
        <div className="flex items-center gap-4">
          <span className={cn("grid size-20 place-items-center rounded-full text-4xl clay", COLOR_BG[f.avatar_color])}>{f.avatar_emoji}</span>
          <div>
            <p className="font-bold">@{profile?.username}</p>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => <button key={e} onClick={() => setF({ ...f, avatar_emoji: e })} className={cn("grid size-10 place-items-center rounded-full text-xl", f.avatar_emoji === e ? "bg-lav/70 clay-soft" : "bg-background clay-in")}>{e}</button>)}
        </div>
        <div className="flex gap-2">
          {Object.keys(COLOR_BG).map((c) => <button key={c} onClick={() => setF({ ...f, avatar_color: c })} aria-label={c} className={cn("size-9 rounded-full clay-soft", COLOR_BG[c], f.avatar_color === c && "ring-2 ring-foreground")} />)}
        </div>
        <input value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} placeholder="Display name" maxLength={40} className="w-full rounded-2xl bg-background clay-in px-4 py-3 outline-none" />
        <textarea value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="Bio (160 chars)" maxLength={160} className="min-h-20 w-full rounded-2xl bg-background clay-in px-4 py-3 outline-none" />
        <div className="flex gap-3">
          <button onClick={save} className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground clay-btn">Save</button>
          <button onClick={logout} className="rounded-full bg-card px-6 py-3 font-semibold clay-btn">Log out</button>
        </div>
      </section>
      <section className="space-y-4 rounded-[1.75rem] bg-card p-6 clay">
        <h2 className="text-lg font-bold">College community</h2>
        <CollegePicker />
      </section>
    </AppShell>
  );
}

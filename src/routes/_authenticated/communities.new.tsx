import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { PageTitle } from "@/components/Feed";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { COLOR_BG } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/communities/new")({
  head: () => ({
    meta: [
      { title: "Start a community — Spill Up Tea" },
      { name: "description", content: "Create a new community and gather your people." },
      { property: "og:title", content: "Start a community — Spill Up Tea" },
      { property: "og:description", content: "Create a new community on Spill Up Tea." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewCommunity,
});

const schema = z.object({
  name: z.string().trim().min(2, "Name needs 2+ characters").max(50),
  slug: z.string().regex(/^[a-z0-9_]{2,30}$/, "Handle: 2–30 lowercase letters, numbers or _"),
  description: z.string().trim().max(300),
});
const EMOJIS = ["🫧", "💻", "🎧", "🎮", "📚", "🍜", "🎨", "🏀", "🌱", "🐾", "✈️", "🧠"];

function NewCommunity() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", slug: "", description: "", emoji: "🫧", color: "lav" });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(f);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Invalid");
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("communities").insert({ ...f, name: f.name.trim(), description: f.description.trim(), owner_id: user.id });
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "That handle is taken 😬" : error.message);
    qc.invalidateQueries({ queryKey: ["communities"] });
    toast("Community created 🎉");
    navigate({ to: "/c/$slug", params: { slug: f.slug } });
  };

  const input = "w-full rounded-2xl bg-background clay-in px-4 py-3 outline-none placeholder:text-muted-foreground";
  return (
    <AppShell>
      <PageTitle emoji="🫂" title="Start a community" sub="You'll be the owner and can appoint moderators." />
      <form onSubmit={submit} className="space-y-4 rounded-[1.75rem] bg-card clay p-6">
        <input className={input} placeholder="Name (e.g. Late Night Coders)" value={f.name} maxLength={50}
          onChange={(e) => setF({ ...f, name: e.target.value, slug: f.slug || "" })} />
        <div className="flex items-center gap-2 rounded-2xl bg-background clay-in px-4 py-3">
          <span className="font-semibold text-muted-foreground">c/</span>
          <input className="w-full bg-transparent outline-none" placeholder="handle" value={f.slug} maxLength={30}
            onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} />
        </div>
        <textarea className={cn(input, "min-h-24 resize-none")} placeholder="What's it about?" value={f.description} maxLength={300}
          onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((em) => (
            <button type="button" key={em} onClick={() => setF({ ...f, emoji: em })} className={cn("grid size-10 place-items-center rounded-full text-lg", f.emoji === em ? "bg-lav/70 clay-soft" : "bg-background clay-in")}>{em}</button>
          ))}
        </div>
        <div className="flex gap-2">
          {Object.keys(COLOR_BG).map((c) => (
            <button type="button" key={c} onClick={() => setF({ ...f, color: c })} aria-label={c} className={cn("size-9 rounded-full clay-soft", COLOR_BG[c], f.color === c && "ring-2 ring-foreground")} />
          ))}
        </div>
        <button disabled={busy} className="w-full rounded-full bg-primary py-3.5 font-semibold text-primary-foreground clay-btn disabled:opacity-50">{busy ? "Creating…" : "Create community"}</button>
      </form>
    </AppShell>
  );
}

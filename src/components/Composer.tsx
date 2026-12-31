import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listCommunities } from "@/lib/communities";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { TYPE_META, type PostType } from "@/lib/posts";
import { cn } from "@/lib/utils";

const MAX = 1000;

export function Composer({ onPosted, communityId }: { onPosted?: (id: string) => void; communityId?: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [type, setType] = useState<PostType>("gossip");
  const [content, setContent] = useState("");
  const [anon, setAnon] = useState(true);
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [community, setCommunity] = useState<string>(communityId ?? "");
  const { data: mine } = useQuery({ queryKey: ["communities", "mine", user?.id], enabled: !!user && !communityId, queryFn: () => listCommunities({ mine: true }) });

  const submit = async () => {
    if (!user || !content.trim()) return;
    const opts = options.map((o) => o.trim()).filter(Boolean);
    if (type === "poll" && opts.length < 2) return toast.error("Polls need at least 2 options");
    setBusy(true);
    const { data, error } = await supabase
      .from("posts")
      .insert({ author_id: user.id, type, content: content.trim(), is_anonymous: anon, community_id: community || null })
      .select("id")
      .single();
    if (error || !data) { setBusy(false); return toast.error(error?.message ?? "Couldn't post"); }
    if (type === "poll") {
      const { error: e2 } = await supabase.from("poll_options").insert(opts.map((label, position) => ({ post_id: data.id, label, position })));
      if (e2) toast.error("Poll options failed");
    }
    setBusy(false);
    setContent(""); setOptions(["", ""]);
    toast("Spilled 🫧");
    qc.invalidateQueries({ queryKey: ["posts"] });
    qc.invalidateQueries({ queryKey: ["community"] });
    qc.invalidateQueries({ queryKey: ["trending-tags"] });
    onPosted?.(data.id);
  };

  return (
    <section className="rounded-[1.75rem] bg-card clay p-5 md:p-6">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TYPE_META) as PostType[]).map((t) => (
          <button key={t} onClick={() => setType(t)} className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold transition", type === t ? cn(TYPE_META[t].bg, "clay-soft") : "bg-card clay-in text-muted-foreground")}>
            {TYPE_META[t].emoji} {TYPE_META[t].label}
          </button>
        ))}
      </div>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value.slice(0, MAX))}
        placeholder={type === "poll" ? "Ask the people…" : type === "confession" ? "What have you been holding in?" : "Spill something… use #tags"}
        className="mt-4 min-h-32 w-full resize-none rounded-2xl bg-background clay-in p-4 text-lg font-medium outline-none placeholder:text-muted-foreground"
      />
      {type === "poll" && (
        <div className="mt-3 space-y-2">
          {options.map((o, i) => (
            <input key={i} value={o} maxLength={80} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} className="w-full rounded-2xl bg-background clay-in px-4 py-2.5 text-sm outline-none" />
          ))}
          {options.length < 4 && <button onClick={() => setOptions([...options, ""])} className="text-sm font-semibold text-muted-foreground">+ add option</button>}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={() => setAnon(!anon)} className={cn("flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold", anon ? "bg-mint/60 clay-soft" : "bg-card clay-in text-muted-foreground")}>
          {anon ? "🫥 Anonymous" : "🙋 As me"}
        </button>
        {!communityId && !!mine?.length && (
          <select value={community} onChange={(e) => setCommunity(e.target.value)} className="rounded-full bg-card clay-in px-4 py-2 text-sm font-semibold outline-none">
            <option value="">🌍 Global</option>
            {mine.map((c) => <option key={c.id} value={c.id}>{c.emoji} c/{c.slug}</option>)}
          </select>
        )}
        <span className="text-xs text-muted-foreground">{content.length}/{MAX}</span>
        <button disabled={busy || !content.trim()} onClick={submit} className="ml-auto rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground clay-btn disabled:opacity-50">
          {busy ? "Spilling…" : "🫧 Spill it"}
        </button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">No real names, phone numbers, emails or addresses. Jokes yes, bullying no.</p>
    </section>
  );
}

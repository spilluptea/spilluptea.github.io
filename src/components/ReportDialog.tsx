import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const REASONS = ["Harassment or bullying", "Private info / doxxing", "Threats or violence", "Hate speech", "Sexual content", "Spam", "Other"];

export function ReportDialog({ open, onOpenChange, postId, commentId }: { open: boolean; onOpenChange: (o: boolean) => void; postId?: string; commentId?: string }) {
  const { user } = useAuth();
  const [reason, setReason] = useState<string>(REASONS[0] ?? "Other");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("reports").insert({ reporter_id: user.id, post_id: postId ?? null, comment_id: commentId ?? null, reason, details: details.slice(0, 500) });
    setBusy(false);
    if (error) return toast.error("Report failed");
    toast("Thanks — our mods will take a look 🛡️");
    onOpenChange(false);
    setDetails("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-0 bg-card clay">
        <DialogHeader><DialogTitle>🚩 Report this</DialogTitle></DialogHeader>
        <div className="flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button key={r} onClick={() => setReason(r)} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", reason === r ? "bg-pink/60 clay-soft" : "bg-card clay-in text-muted-foreground")}>{r}</button>
          ))}
        </div>
        <textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Anything else? (optional)" className="min-h-20 w-full rounded-2xl bg-background clay-in p-3 text-sm outline-none" />
        <button disabled={busy} onClick={submit} className="rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground clay-btn disabled:opacity-50">Send report</button>
      </DialogContent>
    </Dialog>
  );
}

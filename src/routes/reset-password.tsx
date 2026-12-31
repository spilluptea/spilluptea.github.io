import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/AppShell";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — Spill Up Tea" },
      { name: "description", content: "Set a new password for your Spill Up Tea account." },
      { property: "og:title", content: "Reset password — Spill Up Tea" },
      { property: "og:description", content: "Set a new password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [pw, setPw] = useState("");
  const navigate = useNavigate();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error("8+ characters please");
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return toast.error(error.message);
    toast("Password updated ✨");
    navigate({ to: "/home" });
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-[2rem] bg-card clay p-8">
        <Logo />
        <h1 className="text-3xl font-bold">New password</h1>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" className="w-full rounded-2xl bg-background clay-in px-4 py-3 outline-none" />
        <button className="w-full rounded-full bg-primary py-3.5 font-semibold text-primary-foreground clay-btn">Update password</button>
      </form>
    </div>
  );
}

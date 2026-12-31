import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => z.object({ mode: z.enum(["login", "signup", "forgot"]).optional() }).parse(s),
  head: () => ({
    meta: [
      { title: "Join Spill Up Tea — Log in or sign up" },
      { name: "description", content: "Create your Spill Up Tea account or log in to start spilling." },
      { property: "og:title", content: "Join Spill Up Tea" },
      { property: "og:description", content: "Log in or sign up to start spilling anonymously." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const signupSchema = z.object({
  username: z.string().regex(/^[a-z0-9_]{3,20}$/, "Username: 3–20 lowercase letters, numbers or _"),
  display_name: z.string().trim().min(1, "Display name required").max(40),
  email: z.string().trim().email("Valid email please"),
  password: z.string().min(8, "Password must be 8+ characters").regex(/[0-9]/, "Add at least one number"),
  age: z.literal(true, { errorMap: () => ({ message: "You must be 16 or older" }) }),
});

function AuthPage() {
  const { mode = "login" } = Route.useSearch();
  const navigate = useNavigate();
  const { user, profile, profileReady } = useAuth();
  const [f, setF] = useState({ username: "", display_name: "", email: "", password: "", age: false });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !profileReady) return;
    navigate({ to: profile?.college_onboarding_completed ? "/home" : "/college" });
  }, [user, profile, profileReady, navigate]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : k === "username" ? e.target.value.toLowerCase() : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const parsed = signupSchema.safeParse(f);
        if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Invalid input");
        const { data: taken } = await supabase.from("profiles").select("id").eq("username", f.username).maybeSingle();
        if (taken) return toast.error("That username is taken 😬");
        const { error } = await supabase.auth.signUp({
          email: f.email, password: f.password,
          options: { emailRedirectTo: window.location.origin, data: { username: f.username, display_name: f.display_name } },
        });
        if (error) return toast.error(error.message);
        setSent("Check your inbox to confirm your email, then log in 💌");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) return toast.error(error.message);
        setSent("If that email exists, a reset link is on its way 💌");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
        if (error) return toast.error(error.message);
        navigate({ to: "/home" });
      }
    } finally { setBusy(false); }
  };

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) toast.error("Google sign-in failed");
  };

  const input = "w-full rounded-2xl bg-background clay-in px-4 py-3 outline-none placeholder:text-muted-foreground";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-[2rem] bg-card clay p-8">
        <Logo />
        <h1 className="mt-6 text-3xl font-bold tracking-tight">{mode === "signup" ? "Join the chaos" : mode === "forgot" ? "Forgot password" : "Welcome back"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{mode === "signup" ? "Your account is private. Your posts can be anonymous." : mode === "forgot" ? "We'll email you a reset link." : "Log in to keep spilling."}</p>

        {sent ? (
          <div className="mt-6 rounded-2xl bg-mint/50 p-5 font-semibold clay-soft">{sent}</div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-3">
            {mode === "signup" && (
              <>
                <input className={input} placeholder="username" value={f.username} onChange={set("username")} maxLength={20} />
                <input className={input} placeholder="Display name" value={f.display_name} onChange={set("display_name")} maxLength={40} />
              </>
            )}
            <input className={input} type="email" placeholder="Email" value={f.email} onChange={set("email")} required />
            {mode !== "forgot" && <input className={input} type="password" placeholder="Password" value={f.password} onChange={set("password")} required />}
            {mode === "signup" && (
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" checked={f.age} onChange={set("age")} className="size-4 accent-[var(--lav)]" />
                I'm 16+ and agree to the <Link to="/guidelines" className="underline">community guidelines</Link>
              </label>
            )}
            <button disabled={busy} className="w-full rounded-full bg-primary py-3.5 font-semibold text-primary-foreground clay-btn disabled:opacity-50">
              {busy ? "…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Log in"}
            </button>
          </form>
        )}

        {mode !== "forgot" && !sent && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" />or<div className="h-px flex-1 bg-border" /></div>
            <button onClick={google} className="w-full rounded-full bg-card py-3.5 font-semibold clay-btn">Continue with Google</button>
          </>
        )}

        <div className="mt-6 space-y-1 text-center text-sm text-muted-foreground">
          {mode === "login" && (
            <>
              <p>New here? <Link to="/auth" search={{ mode: "signup" }} className="font-semibold text-foreground underline">Sign up</Link></p>
              <p><Link to="/auth" search={{ mode: "forgot" }} className="underline">Forgot password?</Link></p>
            </>
          )}
          {mode !== "login" && <p>Have an account? <Link to="/auth" search={{ mode: "login" }} className="font-semibold text-foreground underline">Log in</Link></p>}
        </div>
      </div>
    </div>
  );
}

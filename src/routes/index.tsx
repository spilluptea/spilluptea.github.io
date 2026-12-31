import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { Feed } from "@/components/Feed";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Spill Up Tea — Spill it. Find your people." },
      { name: "description", content: "Anonymous confessions, campus gossip, jokes and polls. Spill the tea without a name attached — and without the cruelty." },
      { property: "og:title", content: "Spill Up Tea — Spill it. Find your people." },
      { property: "og:description", content: "Anonymous confessions, campus gossip, jokes and polls." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { user, profile, profileReady } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && profileReady && !profile?.college_onboarding_completed) {
      navigate({ to: "/college" });
    }
  }, [user, profile, profileReady, navigate]);

  return (
    <AppShell>
      <section className="relative overflow-hidden rounded-[2rem] bg-card clay p-8 md:p-12">
        <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-pink/50 clay-soft animate-bob" />
        <div className="pointer-events-none absolute -left-8 bottom-0 size-28 rounded-full bg-mint/50 clay-soft" />
        <div className="pointer-events-none absolute right-16 top-24 size-16 rounded-full bg-sun/60 clay-soft animate-bob" />
        <div className="relative max-w-xl">
          <span className="inline-block rounded-full bg-lav/60 px-4 py-1.5 text-xs font-bold uppercase tracking-wider clay-soft">🫧 100% anonymous</span>
          <h1 className="mt-5 text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl">Spill it.<br />Find your people.</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">Drop gossip, confessions, jokes and hot takes without your name attached. Funny, chaotic, a little messy — never cruel.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            {user ? (
              <Link to="/create" className="rounded-full bg-primary px-7 py-3.5 font-semibold text-primary-foreground clay-btn">🫧 Spill the tea</Link>
            ) : (
              <Link to="/auth" search={{ mode: "signup" }} className="rounded-full bg-primary px-7 py-3.5 font-semibold text-primary-foreground clay-btn">🫧 Spill the tea</Link>
            )}
            <Link to={user ? "/home" : "/explore"} className="rounded-full bg-card px-7 py-3.5 font-semibold clay-btn">See the feed</Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["🙈", "Confess", "Things you'd never say out loud. Nobody knows it's you."],
          ["🗳️", "Poll the people", "Settle debates your group chat can't."],
          ["🛡️", "Stay kind", "No names, numbers or bullying. Reports go to real mods."],
        ].map(([e, t, b]) => (
          <div key={t} className="rounded-3xl bg-card clay p-5">
            <div className="text-2xl">{e}</div>
            <p className="mt-2 font-bold">{t}</p>
            <p className="text-sm text-muted-foreground">{b}</p>
          </div>
        ))}
      </div>

      <h2 className="px-1 text-xl font-bold">Fresh off the grill 🍳</h2>
      <Feed params={{ mode: "latest" }} />
    </AppShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PageTitle } from "@/components/Feed";

export const Route = createFileRoute("/guidelines")({
  head: () => ({
    meta: [
      { title: "Community guidelines — Spill Up Tea" },
      { name: "description", content: "How to spill tea, not hate: the Spill Up Tea community rules." },
      { property: "og:title", content: "Community guidelines — Spill Up Tea" },
      { property: "og:description", content: "Spill tea, not hate." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell>
      <PageTitle emoji="🛡️" title="Spill tea, not hate" sub="The only rules that matter." />
      <div className="space-y-4">
        {[
          ["✅", "Do", "Embarrassing stories, harmless jokes, campus chaos, hot takes, honest confessions."],
          ["🚫", "No private info", "No full names of private people, phone numbers, emails, addresses, or screenshots of private chats."],
          ["🚫", "No bullying or threats", "Joking with friends is fine. Targeting, humiliating or threatening someone is not."],
          ["🚫", "No hate or sexual content", "Zero tolerance for hate speech, sexual content involving anyone without consent, or minors."],
          ["🚩", "Report it", "See something off? Tap 🚩 on any post. Moderators review every report."],
          ["🫥", "Anonymous ≠ untraceable", "Others can't see who you are, but we can act on serious abuse."],
        ].map(([e, t, b]) => (
          <div key={t} className="rounded-3xl bg-card clay p-5">
            <p className="font-bold">{e} {t}</p>
            <p className="mt-1 text-sm text-muted-foreground">{b}</p>
          </div>
        ))}
      </div>
    </AppShell>
  ),
});

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { CollegePicker } from "@/components/CollegePicker";
import { PageTitle } from "@/components/Feed";
import { completeCollegeOnboarding } from "@/lib/communities";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/college")({
  head: () => ({
    meta: [
      { title: "Choose your college — Spill Up Tea" },
      { name: "description", content: "Choose a college community or skip for now." },
    ],
  }),
  component: CollegeOnboarding,
});

function CollegeOnboarding() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const finish = () => {
    void queryClient.invalidateQueries({ queryKey: ["me", user?.id] });
    void navigate({ to: "/home" });
  };

  const skip = async () => {
    try {
      await completeCollegeOnboarding();
      toast("You can choose a college later in Settings");
      finish();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Couldn't save your choice");
    }
  };

  return (
    <AppShell rail={false}>
      <PageTitle
        emoji="🎓"
        title="Find your college people"
        sub="Join a space for your campus, or keep using Spill Up Tea without one."
      />
      <section className="rounded-[1.75rem] bg-card p-5 clay md:p-6">
        <CollegePicker onSelected={finish} onSkip={() => void skip()} />
      </section>
    </AppShell>
  );
}

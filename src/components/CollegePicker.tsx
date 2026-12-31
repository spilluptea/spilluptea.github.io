import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import {
  createCollege,
  getMyCollege,
  listColleges,
  setMyCollege,
  type College,
} from "@/lib/communities";
import { fmt } from "@/lib/posts";
import { cn } from "@/lib/utils";

export function CollegePicker({
  onSelected,
  onSkip,
}: {
  onSelected?: (college: College) => void;
  onSkip?: () => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const query = search.trim();
  const {
    data: colleges,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["colleges", user?.id, query],
    enabled: !!user,
    queryFn: () => listColleges(query),
  });
  const { data: selectedCollege } = useQuery({
    queryKey: ["my-college", user?.id],
    enabled: !!user,
    queryFn: getMyCollege,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["colleges"] });
    void queryClient.invalidateQueries({ queryKey: ["my-college", user?.id] });
    void queryClient.invalidateQueries({ queryKey: ["me", user?.id] });
    void queryClient.invalidateQueries({ queryKey: ["posts"] });
    void queryClient.invalidateQueries({ queryKey: ["community"] });
  };

  const choose = async (collegeId: string) => {
    setBusy(true);
    try {
      const college = await setMyCollege(collegeId);
      if (!college) throw new Error("College selection was not saved");
      refresh();
      toast("College selected");
      onSelected?.(college);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Couldn't select college");
    } finally {
      setBusy(false);
    }
  };

  const addCollege = async () => {
    if (!query) return;
    setBusy(true);
    try {
      const created = await createCollege(query);
      const college = await setMyCollege(created.id);
      if (!college) throw new Error("College selection was not saved");
      refresh();
      toast("College added and selected");
      onSelected?.(college);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Couldn't add college");
    } finally {
      setBusy(false);
    }
  };

  const exactMatch = colleges?.some(
    (college) => college.name.toLowerCase() === query.toLowerCase(),
  );

  return (
    <section className="space-y-4">
      <div>
        <p className="font-bold">Your college</p>
        <p className="mt-1 text-sm text-muted-foreground">
          College association is self-reported and not verified.
        </p>
        {selectedCollege && (
          <p className="mt-2 text-sm font-semibold">Currently selected: {selectedCollege.name}</p>
        )}
      </div>

      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search colleges…"
        className="w-full rounded-full bg-background px-5 py-3 clay-in outline-none placeholder:text-muted-foreground"
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Looking for colleges…</p>
      ) : error ? (
        <p className="text-sm text-destructive">Couldn't load colleges. Try again.</p>
      ) : colleges?.length ? (
        <div className="max-h-64 space-y-2 overflow-y-auto">
          {colleges.map((college) => {
            const selected = college.id === selectedCollege?.id;
            return (
              <div
                key={college.id}
                className="flex items-center gap-3 rounded-2xl bg-background px-4 py-3 clay-in"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky/60 clay-soft">
                  🎓
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{college.name}</p>
                  {college.members !== undefined && (
                    <p className="text-xs text-muted-foreground">{fmt(college.members)} members</p>
                  )}
                </div>
                <button
                  disabled={busy || selected}
                  onClick={() => void choose(college.id)}
                  className={cn(
                    "rounded-full px-4 py-2 text-xs font-semibold clay-btn disabled:opacity-60",
                    selected ? "bg-mint/60" : "bg-primary text-primary-foreground",
                  )}
                >
                  {selected ? "Selected" : "Select"}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {query ? "No matching colleges yet." : "No colleges listed yet."}
        </p>
      )}

      {query && !isLoading && !error && !exactMatch && (
        <button
          disabled={busy}
          onClick={() => void addCollege()}
          className="w-full rounded-full bg-card px-5 py-3 text-sm font-semibold clay-btn disabled:opacity-50"
        >
          Add “{query}” and select it
        </button>
      )}

      {onSkip && (
        <button
          disabled={busy}
          onClick={onSkip}
          className="w-full rounded-full bg-card px-5 py-3 text-sm font-semibold clay-btn disabled:opacity-50"
        >
          Skip for now
        </button>
      )}
    </section>
  );
}

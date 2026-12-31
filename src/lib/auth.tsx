import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_emoji: string;
  avatar_color: string;
  college_onboarding_completed: boolean;
};

type AuthCtx = { user: User | null; session: Session | null; ready: boolean; profileReady: boolean; profile: Profile | null };
const Ctx = createContext<AuthCtx>({ user: null, session: null, ready: false, profileReady: false, profile: null });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        if (event === "SIGNED_OUT") qc.clear();
        else qc.invalidateQueries();
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, [qc]);

  const user = session?.user ?? null;
  const profileQuery = useQuery({
    queryKey: ["me", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      return (data as Profile) ?? null;
    },
  });

  return <Ctx.Provider value={{
    user,
    session,
    ready,
    profileReady: !user || profileQuery.isFetched,
    profile: profileQuery.data ?? null,
  }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

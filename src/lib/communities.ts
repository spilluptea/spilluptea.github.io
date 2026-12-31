import { supabase } from "@/integrations/supabase/client";

export type CommunityRole = "owner" | "moderator" | "member";
export type College = {
  id: string;
  name: string;
  slug: string;
  community_id: string;
  community_slug: string;
  members?: number;
  is_my_college?: boolean;
};
export type CommunitySummary = {
  id: string; slug: string; name: string; description: string; emoji: string; color: string;
  kind: "public" | "college"; college_id?: string | null; members: number; my_role: CommunityRole | null;
};
export type CommunityMember = { user_id: string; role: CommunityRole; username: string; display_name: string; emoji: string; color: string };
export type Community = CommunitySummary & {
  created_at: string;
  rules: { id: string; title: string; body: string }[];
  member_list: CommunityMember[];
};

export async function listCommunities(p: { search?: string; mine?: boolean } = {}): Promise<CommunitySummary[]> {
  const { data, error } = await supabase.rpc("list_communities", { _search: p.search || undefined, _mine: p.mine ?? false });
  if (error) throw error;
  return (data as unknown as CommunitySummary[]) ?? [];
}

export async function getCommunity(slug: string): Promise<Community | null> {
  const { data, error } = await supabase.rpc("get_community", { _slug: slug });
  if (error) throw error;
  return (data as unknown as Community) ?? null;
}

export async function joinCommunity(id: string, userId: string) {
  const { error } = await supabase.from("community_members").insert({ community_id: id, user_id: userId });
  if (error) throw error;
}

export async function leaveCommunity(id: string, userId: string) {
  const { error } = await supabase.from("community_members").delete().eq("community_id", id).eq("user_id", userId);
  if (error) throw error;
}

export async function listColleges(search?: string): Promise<College[]> {
  const { data, error } = await supabase.rpc("list_colleges", { _search: search || undefined });
  if (error) throw error;
  return (data as unknown as College[]) ?? [];
}

export async function createCollege(name: string): Promise<College> {
  const { data, error } = await supabase.rpc("create_college", { _name: name });
  if (error) throw error;
  return data as unknown as College;
}

export async function setMyCollege(collegeId: string | null): Promise<College | null> {
  const { data, error } = await supabase.rpc("set_my_college", { _college_id: collegeId });
  if (error) throw error;
  return (data as unknown as College | null) ?? null;
}

export async function completeCollegeOnboarding(): Promise<void> {
  const { error } = await supabase.rpc("complete_college_onboarding");
  if (error) throw error;
}

export async function getMyCollege(): Promise<College | null> {
  const { data, error } = await supabase.rpc("get_my_college");
  if (error) throw error;
  return (data as unknown as College | null) ?? null;
}

import { supabase } from "@/integrations/supabase/client";
import type { Post } from "@/lib/posts";

export type AdminOverview = {
  users: number;
  posts: number;
  communities: number;
  pendingReports: number;
  colleges: number;
};

export type ReportRow = {
  id: string;
  reporter_id: string;
  reporter_username: string | null;
  post_id: string | null;
  comment_id: string | null;
  reason: string;
  details: string;
  status: string;
  created_at: string;
  target_post_id: string | null;
  reported_post: Post | null;
  reported_comment: AdminComment | null;
};

export type AdminComment = {
  id: string;
  content: string;
  created_at: string;
  author_name: string;
  author_username: string | null;
  post_id: string;
  post_content: string;
  post_type: string;
  post_created_at: string;
  community_name: string | null;
  community_slug: string | null;
};

async function loadVisiblePosts(search?: string): Promise<Post[]> {
  const { data, error } = await supabase.rpc("get_posts", {
    _mode: "latest",
    _search: search?.trim() || undefined,
    _limit: 100,
  });
  if (error) throw error;
  return (data as unknown as Post[]) ?? [];
}

async function loadCommentsForPosts(posts: Post[]): Promise<AdminComment[]> {
  const commentGroups = await Promise.all(
    posts.filter((post) => post.comment_count > 0).map(async (post) => {
      const { data, error } = await supabase.rpc("get_comments", { _post_id: post.id });
      if (error) throw error;

      return ((data as unknown as {
        id: string;
        content: string;
        created_at: string;
        author_name: string;
        author_username: string | null;
      }[]) ?? []).map((comment) => ({
        ...comment,
        post_id: post.id,
        post_content: post.content,
        post_type: post.type,
        post_created_at: post.created_at,
        community_name: post.community_name ?? null,
        community_slug: post.community_slug ?? null,
      }));
    }),
  );

  return commentGroups.flat().sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function currentUserIsAdmin(userId?: string | null): Promise<boolean> {
  if (!userId) return false;

  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .limit(1);

  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

export async function loadAdminOverview(): Promise<AdminOverview> {
  const [users, posts, communities, pendingReports, colleges] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("posts").select("id", { count: "exact", head: true }),
    supabase.from("communities").select("id", { count: "exact", head: true }),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("colleges").select("id", { count: "exact", head: true }),
  ]);

  if (users.error) throw users.error;
  if (posts.error) throw posts.error;
  if (communities.error) throw communities.error;
  if (pendingReports.error) throw pendingReports.error;
  if (colleges.error) throw colleges.error;

  return {
    users: users.count ?? 0,
    posts: posts.count ?? 0,
    communities: communities.count ?? 0,
    pendingReports: pendingReports.count ?? 0,
    colleges: colleges.count ?? 0,
  };
}

export async function loadReports(): Promise<ReportRow[]> {
  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) throw error;
  const reports = data ?? [];
  const [visiblePosts, reporterResult] = await Promise.all([
    loadVisiblePosts(),
    reports.length
      ? supabase.from("profiles").select("id, username").in("id", [...new Set(reports.map((report) => report.reporter_id))])
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (reporterResult.error) throw reporterResult.error;

  const visibleComments = await loadCommentsForPosts(visiblePosts);
  const postById = new Map(visiblePosts.map((post) => [post.id, post]));
  const commentById = new Map(visibleComments.map((comment) => [comment.id, comment]));
  const missingPostIds = [...new Set(reports.flatMap((report) => report.post_id && !postById.has(report.post_id) ? [report.post_id] : []))];

  const reportedPostGroups = await Promise.all(missingPostIds.map(async (id) => {
    const { data: postData, error: postError } = await supabase.rpc("get_posts", {
      _mode: "latest",
      _post_id: id,
      _limit: 1,
    });
    if (postError) throw postError;
    return (postData as unknown as Post[]) ?? [];
  }));
  for (const post of reportedPostGroups.flat()) postById.set(post.id, post);

  const reporterById = new Map((reporterResult.data ?? []).map((profile) => [profile.id, profile.username]));

  return reports.map((report) => {
    const reported_comment = commentById.get(report.comment_id ?? "") ?? null;
    const reported_post = report.post_id
      ? postById.get(report.post_id) ?? null
      : reported_comment
        ? postById.get(reported_comment.post_id) ?? null
        : null;

    return {
      ...report,
      reporter_username: reporterById.get(report.reporter_id) ?? null,
      target_post_id: report.post_id ?? reported_comment?.post_id ?? null,
      reported_post,
      reported_comment,
    };
  });
}

export async function updateReportStatus(id: string, status: "resolved" | "dismissed") {
  const { error } = await supabase.from("reports").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function deleteAdminPost(id: string) {
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteAdminComment(id: string) {
  const { error } = await supabase.from("comments").delete().eq("id", id);
  if (error) throw error;
}

export async function loadPosts(search?: string) {
  return loadVisiblePosts(search);
}

export async function loadComments() {
  const posts = await loadVisiblePosts();
  return loadCommentsForPosts(posts);
}

export async function loadProfiles(search?: string) {
  let req = supabase
    .from("profiles")
    .select("id, username, display_name, bio, avatar_emoji, avatar_color, created_at, college_onboarding_completed")
    .order("created_at", { ascending: false })
    .limit(200);
  if (search && search.trim()) {
    const q = search.trim();
    req = req.or(`username.ilike.%${q}%,display_name.ilike.%${q}%`);
  }
  const { data, error } = await req;
  if (error) throw error;
  return data ?? [];
}

export async function loadCommunities() {
  const [{ data, error }, { data: communityData, error: communityError }] = await Promise.all([
    supabase.from("communities").select("id, slug, name, description, kind, created_at").order("created_at", { ascending: false }).limit(200),
    supabase.rpc("list_communities", { _mine: false }),
  ]);
  if (error) throw error;
  if (communityError) throw communityError;

  const communitySummaries = (communityData as unknown as { id: string; members: number }[]) ?? [];
  const membersById = new Map(communitySummaries.map((community) => [community.id, community.members]));
  return (data ?? []).map((community) => ({ ...community, members: membersById.get(community.id) ?? 0 }));
}

export async function loadColleges() {
  const { data, error } = await supabase.from("colleges").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function loadUserRoleSummary(userId: string) {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw error;
  return data ?? [];
}

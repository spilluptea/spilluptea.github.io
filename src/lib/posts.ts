import { supabase } from "@/integrations/supabase/client";

export type PostType = "gossip" | "confession" | "joke" | "story" | "question" | "poll";
export type Post = {
  id: string;
  type: PostType;
  content: string;
  hashtags: string[];
  created_at: string;
  is_anonymous: boolean;
  author_name: string;
  author_username: string | null;
  author_emoji: string | null;
  author_color: string | null;
  is_mine: boolean | null;
  comment_count: number;
  reactions: Record<string, number>;
  my_reactions: string[];
  is_saved: boolean;
  my_vote: string | null;
  poll_options: { id: string; label: string; votes: number }[] | null;
  community_slug?: string | null;
  community_name?: string | null;
  community_emoji?: string | null;
  can_moderate?: boolean | null;
};

export const REACTIONS = ["😂", "💀", "🔥", "😭", "👀", "🤡"] as const;

export const TYPE_META: Record<PostType, { label: string; emoji: string; bg: string }> = {
  gossip: { label: "Gossip", emoji: "👀", bg: "bg-peach/60" },
  confession: { label: "Confession", emoji: "🙈", bg: "bg-lav/60" },
  joke: { label: "Joke", emoji: "😂", bg: "bg-sun/60" },
  story: { label: "Story", emoji: "📖", bg: "bg-sky/60" },
  question: { label: "Question", emoji: "❓", bg: "bg-pink/60" },
  poll: { label: "Poll", emoji: "🗳️", bg: "bg-mint/60" },
};

export const COLOR_BG: Record<string, string> = {
  pink: "bg-pink/60", lav: "bg-lav/60", mint: "bg-mint/60", peach: "bg-peach/60", sky: "bg-sky/60", sun: "bg-sun/60",
};

export type FeedParams = {
  mode?: "latest" | "trending" | "popular" | "following" | "saved" | "communities" | "college";
  community?: string;
  hashtag?: string;
  author?: string;
  postId?: string;
  type?: string;
  search?: string;
};

export async function fetchPosts(p: FeedParams): Promise<Post[]> {
  const { data, error } = await supabase.rpc("get_posts", {
    _mode: p.mode ?? "latest",
    _hashtag: p.hashtag ?? undefined,
    _author: p.author ?? undefined,
    _post_id: p.postId ?? undefined,
    _type: p.type ?? undefined,
    _search: p.search ?? undefined,
    _community: p.community ?? undefined,
    _limit: 50,
  });
  if (error) throw error;
  return (data as unknown as Post[]) ?? [];
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export function fmt(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);
}

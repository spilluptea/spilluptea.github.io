
-- ENUMS
create type public.app_role as enum ('admin','moderator','user');
create type public.post_type as enum ('gossip','confession','joke','story','question','poll');

-- PROFILES
create table public.profiles (
  id uuid primary key,
  username text not null unique,
  display_name text not null,
  bio text default '' not null,
  avatar_emoji text default '🫥' not null,
  avatar_color text default 'pink' not null,
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,20}$')
);
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

-- ROLES
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- POSTS (author hidden via functions for anonymous posts)
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid,
  type post_type not null default 'gossip',
  content text not null,
  is_anonymous boolean not null default true,
  anon_alias text not null default 'Anonymous',
  hashtags text[] not null default '{}',
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  constraint content_len check (char_length(content) between 1 and 1000)
);
create index on public.posts (created_at desc);
create index on public.posts using gin (hashtags);
grant insert, delete on public.posts to authenticated;
grant select on public.posts to authenticated;
grant all on public.posts to service_role;
alter table public.posts enable row level security;
create policy "own posts read" on public.posts for select to authenticated using (auth.uid() = author_id);
create policy "own posts insert" on public.posts for insert to authenticated with check (auth.uid() = author_id);
create policy "own posts delete" on public.posts for delete to authenticated using (auth.uid() = author_id or public.has_role(auth.uid(),'admin'));

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  position int not null default 0
);
grant select on public.poll_options to anon, authenticated;
grant insert on public.poll_options to authenticated;
grant all on public.poll_options to service_role;
alter table public.poll_options enable row level security;
create policy "options readable" on public.poll_options for select using (true);
create policy "options by post owner" on public.poll_options for insert to authenticated
  with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

create table public.poll_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  option_id uuid not null references public.poll_options(id) on delete cascade,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
grant select, insert on public.poll_votes to authenticated;
grant all on public.poll_votes to service_role;
alter table public.poll_votes enable row level security;
create policy "own votes read" on public.poll_votes for select to authenticated using (auth.uid() = user_id);
create policy "own votes insert" on public.poll_votes for insert to authenticated with check (auth.uid() = user_id);

create table public.reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null,
  emoji text not null check (emoji in ('😂','💀','🔥','😭','👀','🤡')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, emoji)
);
grant select, insert, delete on public.reactions to authenticated;
grant all on public.reactions to service_role;
alter table public.reactions enable row level security;
create policy "own reactions read" on public.reactions for select to authenticated using (auth.uid() = user_id);
create policy "own reactions insert" on public.reactions for insert to authenticated with check (auth.uid() = user_id);
create policy "own reactions delete" on public.reactions for delete to authenticated using (auth.uid() = user_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null,
  content text not null check (char_length(content) between 1 and 500),
  is_anonymous boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.comments (post_id, created_at);
grant select, insert, delete on public.comments to authenticated;
grant all on public.comments to service_role;
alter table public.comments enable row level security;
create policy "own comments read" on public.comments for select to authenticated using (auth.uid() = author_id);
create policy "own comments insert" on public.comments for insert to authenticated with check (auth.uid() = author_id);
create policy "own comments delete" on public.comments for delete to authenticated using (auth.uid() = author_id or public.has_role(auth.uid(),'admin'));

create table public.follows (
  follower_id uuid not null,
  following_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;
grant all on public.follows to service_role;
alter table public.follows enable row level security;
create policy "follows readable" on public.follows for select using (true);
create policy "own follow insert" on public.follows for insert to authenticated with check (auth.uid() = follower_id);
create policy "own follow delete" on public.follows for delete to authenticated using (auth.uid() = follower_id);

create table public.saved_posts (
  user_id uuid not null,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
grant select, insert, delete on public.saved_posts to authenticated;
grant all on public.saved_posts to service_role;
alter table public.saved_posts enable row level security;
create policy "own saves" on public.saved_posts for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.blocks (
  blocker_id uuid not null,
  blocked_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
grant select, insert, delete on public.blocks to authenticated;
grant all on public.blocks to service_role;
alter table public.blocks enable row level security;
create policy "own blocks" on public.blocks for all to authenticated using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reason text not null,
  details text default '' not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "report insert" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy "report read own or admin" on public.reports for select to authenticated using (auth.uid() = reporter_id or public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'moderator'));
create policy "report update admin" on public.reports for update to authenticated using (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'moderator'));

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null,
  actor_id uuid,
  post_id uuid references public.posts(id) on delete cascade,
  body text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
grant select, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "own notifs read" on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy "own notifs update" on public.notifications for update to authenticated using (auth.uid() = user_id);
create policy "own notifs delete" on public.notifications for delete to authenticated using (auth.uid() = user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null,
  recipient_id uuid not null,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.messages (sender_id, recipient_id, created_at);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "msg read" on public.messages for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy "msg send" on public.messages for insert to authenticated with check (
  auth.uid() = sender_id and not exists (select 1 from public.blocks b where b.blocker_id = recipient_id and b.blocked_id = sender_id)
);
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;

-- PROFILE ON SIGNUP
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare base text; uname text; i int := 0;
begin
  base := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1)), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := base || 'user'; end if;
  base := left(base, 16);
  uname := base;
  while exists (select 1 from public.profiles where username = uname) loop
    i := i + 1; uname := base || i::text;
  end loop;
  insert into public.profiles (id, username, display_name)
  values (new.id, uname, coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', uname));
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- MODERATION: block doxxing patterns + extract hashtags + alias
create or replace function public.moderate_post()
returns trigger language plpgsql set search_path = public as $$
declare aliases text[] := array['Mysterious Penguin','Sleepy Ghost','Chaotic Raccoon','Silent Llama','Spicy Pickle','Midnight Owl','Lowkey Capybara','Unhinged Toaster'];
begin
  if new.content ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' then raise exception 'No email addresses allowed — keep it anonymous for everyone.'; end if;
  if new.content ~ '(\+?\d[\d\s\-]{8,}\d)' then raise exception 'No phone numbers allowed.'; end if;
  if new.content ~* '\m(kill yourself|kys)\M' then raise exception 'That crosses the line. Be lame, not cruel.'; end if;
  new.hashtags := coalesce((select array_agg(distinct lower(m[1])) from regexp_matches(new.content, '#([A-Za-z0-9_]{2,30})', 'g') m), '{}');
  if new.is_anonymous then new.anon_alias := aliases[1 + floor(random()*array_length(aliases,1))::int]; end if;
  return new;
end $$;
create trigger posts_moderate before insert on public.posts for each row execute function public.moderate_post();

create or replace function public.moderate_comment()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.content ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' or new.content ~ '(\+?\d[\d\s\-]{8,}\d)' then raise exception 'No personal contact info allowed.'; end if;
  return new;
end $$;
create trigger comments_moderate before insert on public.comments for each row execute function public.moderate_comment();

-- NOTIFICATIONS
create or replace function public.notify_on_reaction() returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select author_id into owner from public.posts where id = new.post_id;
  if owner is not null and owner <> new.user_id then
    insert into public.notifications(user_id, kind, post_id, body) values (owner, 'reaction', new.post_id, 'Someone reacted ' || new.emoji || ' to your post');
  end if; return new;
end $$;
create trigger reactions_notify after insert on public.reactions for each row execute function public.notify_on_reaction();

create or replace function public.notify_on_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select author_id into owner from public.posts where id = new.post_id;
  if owner is not null and owner <> new.author_id then
    insert into public.notifications(user_id, kind, post_id, actor_id, body)
    values (owner, 'comment', new.post_id, case when new.is_anonymous then null else new.author_id end, 'New comment: ' || left(new.content, 80));
  end if; return new;
end $$;
create trigger comments_notify after insert on public.comments for each row execute function public.notify_on_comment();

create or replace function public.notify_on_follow() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications(user_id, kind, actor_id, body) values (new.following_id, 'follow', new.follower_id, 'started following you');
  return new;
end $$;
create trigger follows_notify after insert on public.follows for each row execute function public.notify_on_follow();

-- READ FUNCTIONS (mask anonymous authors)
create or replace function public.get_posts(
  _mode text default 'latest', _hashtag text default null, _author text default null,
  _post_id uuid default null, _type text default null, _search text default null,
  _limit int default 30, _before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); result jsonb;
begin
  with base as (
    select p.* from public.posts p
    left join public.profiles ap on ap.id = p.author_id
    where not p.is_hidden
      and (_post_id is null or p.id = _post_id)
      and (_hashtag is null or lower(_hashtag) = any(p.hashtags))
      and (_type is null or p.type::text = _type)
      and (_search is null or p.content ilike '%' || _search || '%')
      and (_author is null or (ap.username = _author and (not p.is_anonymous or p.author_id = me)))
      and (_before is null or p.created_at < _before)
      and (me is null or p.author_id is null or not exists (select 1 from public.blocks b where b.blocker_id = me and b.blocked_id = p.author_id))
      and (_mode <> 'following' or (not p.is_anonymous and exists (select 1 from public.follows f where f.follower_id = me and f.following_id = p.author_id)))
      and (_mode <> 'saved' or exists (select 1 from public.saved_posts s where s.user_id = me and s.post_id = p.id))
  ), scored as (
    select b.*,
      (select count(*) from public.reactions r where r.post_id = b.id) as rc,
      (select count(*) from public.comments c where c.post_id = b.id) as cc
    from base b
  )
  select coalesce(jsonb_agg(row_to_json(x)::jsonb), '[]'::jsonb) into result from (
    select s.id, s.type, s.content, s.hashtags, s.created_at, s.is_anonymous,
      case when s.is_anonymous or s.author_id is null then s.anon_alias else ap.display_name end as author_name,
      case when s.is_anonymous then null else ap.username end as author_username,
      case when s.is_anonymous then null else ap.avatar_emoji end as author_emoji,
      case when s.is_anonymous then null else ap.avatar_color end as author_color,
      (s.author_id = me) as is_mine,
      s.cc as comment_count,
      (select coalesce(jsonb_object_agg(emoji, n), '{}'::jsonb) from (select emoji, count(*) n from public.reactions where post_id = s.id group by emoji) q) as reactions,
      (select coalesce(jsonb_agg(emoji), '[]'::jsonb) from public.reactions where post_id = s.id and user_id = me) as my_reactions,
      exists (select 1 from public.saved_posts sv where sv.post_id = s.id and sv.user_id = me) as is_saved,
      (select o.option_id from public.poll_votes o where o.post_id = s.id and o.user_id = me) as my_vote,
      case when s.type = 'poll' then (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'votes', (select count(*) from public.poll_votes v where v.option_id = o.id)) order by o.position), '[]'::jsonb) from public.poll_options o where o.post_id = s.id) else null end as poll_options
    from scored s left join public.profiles ap on ap.id = s.author_id
    order by
      case when _mode = 'trending' then (s.rc * 2 + s.cc * 3) / power(extract(epoch from (now() - s.created_at))/3600 + 2, 1.5) end desc nulls last,
      s.created_at desc
    limit least(_limit, 100)
  ) x;
  return result;
end $$;
grant execute on function public.get_posts to anon, authenticated;

create or replace function public.get_comments(_post_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'content', c.content, 'created_at', c.created_at,
    'is_mine', c.author_id = auth.uid(),
    'author_name', case when c.is_anonymous then 'Anonymous' else p.display_name end,
    'author_username', case when c.is_anonymous then null else p.username end,
    'author_emoji', case when c.is_anonymous then null else p.avatar_emoji end,
    'is_op', exists (select 1 from public.posts po where po.id = c.post_id and po.author_id = c.author_id)
  ) order by c.created_at), '[]'::jsonb)
  from public.comments c left join public.profiles p on p.id = c.author_id
  where c.post_id = _post_id
$$;
grant execute on function public.get_comments to anon, authenticated;

create or replace function public.trending_hashtags(_limit int default 8)
returns table(tag text, uses bigint) language sql stable security definer set search_path = public as $$
  select t, count(*) from public.posts, unnest(hashtags) t
  where created_at > now() - interval '14 days' and not is_hidden
  group by t order by count(*) desc limit _limit
$$;
grant execute on function public.trending_hashtags to anon, authenticated;

create or replace function public.profile_stats(_username text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'followers', (select count(*) from public.follows where following_id = p.id),
    'following', (select count(*) from public.follows where follower_id = p.id),
    'posts', (select count(*) from public.posts where author_id = p.id and not is_anonymous),
    'is_following', exists (select 1 from public.follows where follower_id = auth.uid() and following_id = p.id)
  ) from public.profiles p where p.username = _username
$$;
grant execute on function public.profile_stats to anon, authenticated;

-- SEED (system anonymous posts)
insert into public.posts (id, author_id, type, content, is_anonymous, anon_alias, hashtags, created_at) values
 ('00000000-0000-0000-0000-000000000001', null, 'gossip', 'Someone in the library keeps stealing the good chair by the window. Three Tuesdays in a row. I am watching you. 👀 #libraryWars', true, 'Midnight Owl', '{librarywars}', now() - interval '12 minutes'),
 ('00000000-0000-0000-0000-000000000002', null, 'confession', 'I said "you too" to the waiter when they told me to enjoy my food. I will never recover from this. #2amconfessions', true, 'Sleepy Ghost', '{2amconfessions}', now() - interval '1 hour'),
 ('00000000-0000-0000-0000-000000000003', null, 'poll', 'Which campus behavior actually breaks you? #campuslife', true, 'Chaotic Raccoon', '{campuslife}', now() - interval '3 hours'),
 ('00000000-0000-0000-0000-000000000004', null, 'joke', 'My professor said "this will be on the exam" and then never told us which part. That''s not a hint, that''s a threat. 😂 #campuslife', true, 'Spicy Pickle', '{campuslife}', now() - interval '5 hours'),
 ('00000000-0000-0000-0000-000000000005', null, 'story', 'Walked confidently into the wrong lecture, sat through 40 minutes of organic chem, took notes. I''m a history major. #embarrassing', true, 'Lowkey Capybara', '{embarrassing}', now() - interval '8 hours'),
 ('00000000-0000-0000-0000-000000000006', null, 'question', 'Is it weird to wave at the campus cat every morning? It never waves back. #campuslife', true, 'Silent Llama', '{campuslife}', now() - interval '20 hours');
insert into public.poll_options (post_id, label, position) values
 ('00000000-0000-0000-0000-000000000003', 'Replies-all to the class group chat', 0),
 ('00000000-0000-0000-0000-000000000003', 'Eating chips in the silent zone', 1),
 ('00000000-0000-0000-0000-000000000003', 'Standing still at the top of stairs', 2);

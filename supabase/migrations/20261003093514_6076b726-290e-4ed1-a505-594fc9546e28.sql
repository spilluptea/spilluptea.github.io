create type public.community_kind as enum ('public','college');
create type public.community_role as enum ('owner','moderator','member');

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9_]{2,30}$'),
  name text not null check (char_length(name) between 2 and 50),
  description text not null default '',
  emoji text not null default '🫧',
  color text not null default 'lav',
  kind public.community_kind not null default 'public',
  owner_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.communities to anon, authenticated;
grant insert, update, delete on public.communities to authenticated;
grant all on public.communities to service_role;
alter table public.communities enable row level security;

create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null,
  role public.community_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
grant select on public.community_members to anon, authenticated;
grant insert, update, delete on public.community_members to authenticated;
grant all on public.community_members to service_role;
alter table public.community_members enable row level security;

create table public.community_rules (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  position int not null default 0,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.community_rules to anon, authenticated;
grant insert, update, delete on public.community_rules to authenticated;
grant all on public.community_rules to service_role;
alter table public.community_rules enable row level security;

alter table public.posts add column community_id uuid references public.communities(id) on delete set null;
create index posts_community_idx on public.posts(community_id, created_at desc);

create or replace function public.community_role_of(_community uuid, _user uuid)
returns public.community_role language sql stable security definer set search_path = public as $$
  select role from public.community_members where community_id = _community and user_id = _user
$$;

create or replace function public.is_community_mod(_community uuid, _user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.community_role_of(_community, _user) in ('owner','moderator'), false)
$$;

create policy "communities readable" on public.communities for select using (kind = 'public' or public.community_role_of(id, auth.uid()) is not null);
create policy "communities create" on public.communities for insert to authenticated with check (owner_id = auth.uid() and kind = 'public');
create policy "communities owner update" on public.communities for update to authenticated using (public.community_role_of(id, auth.uid()) = 'owner' or public.has_role(auth.uid(),'admin'));
create policy "communities owner delete" on public.communities for delete to authenticated using (public.community_role_of(id, auth.uid()) = 'owner' or public.has_role(auth.uid(),'admin'));

create policy "members readable" on public.community_members for select using (true);
create policy "join public" on public.community_members for insert to authenticated with check (
  user_id = auth.uid() and role = 'member'
  and exists (select 1 from public.communities c where c.id = community_id and c.kind = 'public'));
create policy "leave or mod remove" on public.community_members for delete to authenticated using (
  (user_id = auth.uid() and role <> 'owner') or (role = 'member' and public.is_community_mod(community_id, auth.uid())));
create policy "owner sets roles" on public.community_members for update to authenticated
  using (public.community_role_of(community_id, auth.uid()) = 'owner' and user_id <> auth.uid())
  with check (role in ('moderator','member'));

create policy "rules readable" on public.community_rules for select using (true);
create policy "rules owner manage" on public.community_rules for all to authenticated
  using (public.community_role_of(community_id, auth.uid()) = 'owner')
  with check (public.community_role_of(community_id, auth.uid()) = 'owner');

drop policy "own posts insert" on public.posts;
create policy "own posts insert" on public.posts for insert to authenticated with check (
  auth.uid() = author_id and (community_id is null or public.community_role_of(community_id, auth.uid()) is not null));
drop policy "own posts delete" on public.posts;
create policy "own posts delete" on public.posts for delete to authenticated using (
  auth.uid() = author_id or public.has_role(auth.uid(),'admin') or (community_id is not null and public.is_community_mod(community_id, auth.uid())));
drop policy "own comments delete" on public.comments;
create policy "own comments delete" on public.comments for delete to authenticated using (
  auth.uid() = author_id or public.has_role(auth.uid(),'admin')
  or exists (select 1 from public.posts p where p.id = post_id and p.community_id is not null and public.is_community_mod(p.community_id, auth.uid())));

create or replace function public.handle_new_community()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is not null then
    insert into public.community_members(community_id, user_id, role) values (new.id, new.owner_id, 'owner') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger communities_owner after insert on public.communities for each row execute function public.handle_new_community();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end $$;
create trigger communities_touch before update on public.communities for each row execute function public.touch_updated_at();

revoke execute on function public.handle_new_community() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

create or replace function public.list_communities(_search text default null, _mine boolean default false)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.members desc, x.name), '[]'::jsonb) from (
    select c.id, c.slug, c.name, c.description, c.emoji, c.color, c.kind,
      (select count(*) from public.community_members m where m.community_id = c.id) as members,
      public.community_role_of(c.id, auth.uid()) as my_role
    from public.communities c
    where (c.kind = 'public' or public.community_role_of(c.id, auth.uid()) is not null)
      and (_search is null or c.name ilike '%'||_search||'%' or c.description ilike '%'||_search||'%')
      and (not _mine or public.community_role_of(c.id, auth.uid()) is not null)
  ) x
$$;

create or replace function public.get_community(_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', c.id, 'slug', c.slug, 'name', c.name, 'description', c.description, 'emoji', c.emoji,
    'color', c.color, 'kind', c.kind, 'created_at', c.created_at,
    'members', (select count(*) from public.community_members m where m.community_id = c.id),
    'my_role', public.community_role_of(c.id, auth.uid()),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'body', r.body) order by r.position), '[]'::jsonb) from public.community_rules r where r.community_id = c.id),
    'member_list', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'role', m.role, 'username', p.username, 'display_name', p.display_name, 'emoji', p.avatar_emoji, 'color', p.avatar_color) order by m.role, m.created_at), '[]'::jsonb)
       from (select * from public.community_members where community_id = c.id order by role, created_at limit 100) m join public.profiles p on p.id = m.user_id))
  from public.communities c
  where c.slug = _slug and (c.kind = 'public' or public.community_role_of(c.id, auth.uid()) is not null)
$$;

drop function public.get_posts(text, text, text, uuid, text, text, integer, timestamptz);
create or replace function public.get_posts(_mode text default 'latest', _hashtag text default null, _author text default null, _post_id uuid default null, _type text default null, _search text default null, _limit integer default 30, _before timestamptz default null, _community text default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare me uuid := auth.uid(); result jsonb;
begin
  with base as (
    select p.* from public.posts p
    left join public.profiles ap on ap.id = p.author_id
    left join public.communities cm on cm.id = p.community_id
    where not p.is_hidden
      and (p.community_id is null or cm.kind = 'public' or public.community_role_of(cm.id, me) is not null)
      and (_community is null or cm.slug = _community)
      and (_post_id is null or p.id = _post_id)
      and (_hashtag is null or lower(_hashtag) = any(p.hashtags))
      and (_type is null or p.type::text = _type)
      and (_search is null or p.content ilike '%' || _search || '%')
      and (_author is null or (ap.username = _author and (not p.is_anonymous or p.author_id = me)))
      and (_before is null or p.created_at < _before)
      and (me is null or p.author_id is null or not exists (select 1 from public.blocks b where b.blocker_id = me and b.blocked_id = p.author_id))
      and (_mode <> 'following' or (not p.is_anonymous and exists (select 1 from public.follows f where f.follower_id = me and f.following_id = p.author_id)))
      and (_mode <> 'saved' or exists (select 1 from public.saved_posts s where s.user_id = me and s.post_id = p.id))
      and (_mode <> 'communities' or exists (select 1 from public.community_members m where m.user_id = me and m.community_id = p.community_id))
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
      case when s.type = 'poll' then (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'votes', (select count(*) from public.poll_votes v where v.option_id = o.id)) order by o.position), '[]'::jsonb) from public.poll_options o where o.post_id = s.id) else null end as poll_options,
      cm.slug as community_slug, cm.name as community_name, cm.emoji as community_emoji,
      (s.community_id is not null and public.is_community_mod(s.community_id, me)) as can_moderate
    from scored s left join public.profiles ap on ap.id = s.author_id
    left join public.communities cm on cm.id = s.community_id
    order by
      case when _mode in ('trending','popular') then (s.rc * 2 + s.cc * 3) / power(extract(epoch from (now() - s.created_at))/3600 + 2, 1.5) end desc nulls last,
      s.created_at desc
    limit least(_limit, 100)
  ) x;
  return result;
end $function$;

insert into public.communities (slug, name, description, emoji, color) values
 ('coding','Coding','Programming, projects, DSA, internships and tech.','💻','sky'),
 ('music','Music','Songs on repeat, hot takes and hidden gems.','🎧','lav'),
 ('gaming','Gaming','Clips, rage, wins and recommendations.','🎮','mint'),
 ('memes','Memes','Only the dankest.','🤡','sun'),
 ('relationships','Relationships','Crushes, situationships and advice.','💘','pink'),
 ('startups','Startups','Ideas, founders and side hustles.','🚀','peach'),
 ('ai','AI','Models, tools and the robot uprising.','🤖','sky'),
 ('cybersecurity','Cybersecurity','CTFs, infosec and keeping it safe.','🛡️','mint'),
 ('movies','Movies','Reviews, theories and watchlists.','🎬','peach'),
 ('sports','Sports','Matches, banter and fantasy leagues.','⚽','sun'),
 ('college_life','College Life','Hostels, exams, canteens and chaos.','🎓','lav');
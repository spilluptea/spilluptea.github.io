create table public.colleges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.colleges to anon, authenticated;
grant all on public.colleges to service_role;
alter table public.colleges enable row level security;
create policy "active colleges readable" on public.colleges for select using (is_active);

alter table public.profiles
  add column college_onboarding_completed boolean not null default false;

alter table public.communities
  add column college_id uuid references public.colleges(id) on delete restrict;

insert into public.colleges (slug, name)
select
  'college-' || substr(replace(c.id::text, '-', ''), 1, 12),
  c.name
from public.communities c
where c.kind = 'college';

update public.communities c
set college_id = cl.id
from public.colleges cl
where c.kind = 'college'
  and cl.slug = 'college-' || substr(replace(c.id::text, '-', ''), 1, 12);

alter table public.communities
  add constraint communities_college_kind_check check (
    (kind = 'college' and college_id is not null)
    or (kind <> 'college' and college_id is null)
  );
create unique index communities_college_id_key on public.communities(college_id);

alter table public.community_members
  add column is_college_primary boolean not null default false;

with ranked_college_memberships as (
  select m.community_id, m.user_id,
    row_number() over (partition by m.user_id order by m.created_at, m.community_id) as rank
  from public.community_members m
  join public.communities c on c.id = m.community_id
  where c.kind = 'college'
)
update public.community_members m
set is_college_primary = true
from ranked_college_memberships ranked
where ranked.rank = 1
  and ranked.community_id = m.community_id
  and ranked.user_id = m.user_id;

update public.profiles p
set college_onboarding_completed = true
where exists (
  select 1 from public.community_members m
  where m.user_id = p.id and m.is_college_primary
);

create unique index community_members_one_primary_college_per_user
  on public.community_members(user_id) where is_college_primary;

create or replace function public.is_college_member(_community uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.community_members m
    join public.communities c on c.id = m.community_id
    where m.community_id = _community
      and m.user_id = auth.uid()
      and m.is_college_primary
      and c.kind = 'college'
  )
$$;
grant execute on function public.is_college_member(uuid) to anon, authenticated;

create or replace function public.can_access_post(_post_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.posts p
    left join public.communities c on c.id = p.community_id
    where p.id = _post_id
      and not p.is_hidden
      and (
        p.community_id is null
        or c.kind = 'public'
        or (c.kind = 'college' and public.is_college_member(c.id))
      )
  )
$$;
grant execute on function public.can_access_post(uuid) to anon, authenticated;

create or replace function public.user_can_access_post(_post_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.posts p
    left join public.communities c on c.id = p.community_id
    where p.id = _post_id
      and not p.is_hidden
      and (
        p.community_id is null
        or c.kind = 'public'
        or exists (
          select 1 from public.community_members m
          where m.community_id = c.id and m.user_id = _user_id and m.is_college_primary
        )
      )
  )
$$;
revoke execute on function public.user_can_access_post(uuid, uuid) from public, anon, authenticated;

create or replace function public.notify_on_reaction()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select author_id into owner from public.posts where id = new.post_id;
  if owner is not null and owner <> new.user_id and public.user_can_access_post(new.post_id, owner) then
    insert into public.notifications(user_id, kind, post_id, body)
    values (owner, 'reaction', new.post_id, 'Someone reacted ' || new.emoji || ' to your post');
  end if;
  return new;
end
$$;

create or replace function public.notify_on_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select author_id into owner from public.posts where id = new.post_id;
  if owner is not null and owner <> new.author_id and public.user_can_access_post(new.post_id, owner) then
    insert into public.notifications(user_id, kind, post_id, actor_id, body)
    values (owner, 'comment', new.post_id, case when new.is_anonymous then null else new.author_id end, 'New comment: ' || left(new.content, 80));
  end if;
  return new;
end
$$;

create or replace function public.create_college(_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  normalized_name text;
  generated_college_slug text;
  new_college_id uuid;
  existing_college_name text;
  new_community_id uuid;
  generated_community_slug text;
begin
  if auth.uid() is null then raise exception 'Sign in to add a college'; end if;

  normalized_name := regexp_replace(trim(coalesce(_name, '')), '\s+', ' ', 'g');
  if char_length(normalized_name) < 2 or char_length(normalized_name) > 120 then
    raise exception 'College name must be between 2 and 120 characters';
  end if;

  generated_college_slug := left(trim(both '-' from lower(regexp_replace(normalized_name, '[^a-z0-9]+', '-', 'g'))), 60);
  if generated_college_slug = '' then
    generated_college_slug := 'college-' || substr(md5(lower(normalized_name)), 1, 12);
  end if;

  insert into public.colleges (slug, name)
  values (generated_college_slug, normalized_name)
  on conflict (slug) do nothing;

  select c.id, c.name into new_college_id, existing_college_name
  from public.colleges c where c.slug = generated_college_slug;

  if lower(existing_college_name) <> lower(normalized_name) then
    raise exception 'A college with a similar name already exists';
  end if;

  generated_community_slug := 'college_' || replace(new_college_id::text, '-', '');
  generated_community_slug := left(generated_community_slug, 30);
  insert into public.communities (slug, name, description, emoji, color, kind, college_id)
  values (
    generated_community_slug,
    existing_college_name,
    'Self-reported community for ' || existing_college_name || '. College association is not verified.',
    '🎓',
    'sky',
    'college',
    new_college_id
  )
  on conflict (college_id) do nothing;

  select c.id, c.slug into new_community_id, generated_community_slug
  from public.communities c where c.college_id = new_college_id;

  return jsonb_build_object(
    'id', new_college_id,
    'name', existing_college_name,
    'slug', generated_college_slug,
    'community_id', new_community_id,
    'community_slug', generated_community_slug
  );
end
$$;
revoke execute on function public.create_college(text) from public, anon;
grant execute on function public.create_college(text) to authenticated;

create or replace function public.set_my_college(_college_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  selected record;
begin
  if me is null then raise exception 'Sign in to select a college'; end if;

  delete from public.community_members m
  using public.communities c
  where m.community_id = c.id
    and m.user_id = me
    and c.kind = 'college'
    and m.is_college_primary;

  if _college_id is null then
    update public.profiles set college_onboarding_completed = true where id = me;
    return null;
  end if;

  select cl.id as college_id, cl.name, cl.slug as college_slug,
    cm.id as community_id, cm.slug as community_slug
  into selected
  from public.colleges cl
  join public.communities cm on cm.college_id = cl.id
  where cl.id = _college_id and cl.is_active;

  if not found then raise exception 'College not found or inactive'; end if;

  insert into public.community_members (community_id, user_id, role, is_college_primary)
  values (selected.community_id, me, 'member', true)
  on conflict (community_id, user_id) do update set is_college_primary = true;
  update public.profiles set college_onboarding_completed = true where id = me;

  return jsonb_build_object(
    'id', selected.college_id,
    'name', selected.name,
    'slug', selected.college_slug,
    'community_id', selected.community_id,
    'community_slug', selected.community_slug
  );
end
$$;
revoke execute on function public.set_my_college(uuid) from public, anon;
grant execute on function public.set_my_college(uuid) to authenticated;

create or replace function public.complete_college_onboarding()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in to complete onboarding'; end if;
  update public.profiles set college_onboarding_completed = true where id = auth.uid();
end
$$;
revoke execute on function public.complete_college_onboarding() from public, anon;
grant execute on function public.complete_college_onboarding() to authenticated;

create or replace function public.get_my_college()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', cl.id,
    'name', cl.name,
    'slug', cl.slug,
    'community_id', cm.id,
    'community_slug', cm.slug
  )
  from public.community_members m
  join public.communities cm on cm.id = m.community_id
  join public.colleges cl on cl.id = cm.college_id
  where m.user_id = auth.uid() and m.is_college_primary
  limit 1
$$;
revoke execute on function public.get_my_college() from public, anon;
grant execute on function public.get_my_college() to authenticated;

create or replace function public.list_colleges(_search text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', cl.id,
    'name', cl.name,
    'slug', cl.slug,
    'community_id', cm.id,
    'community_slug', cm.slug,
    'members', (select count(*) from public.community_members m where m.community_id = cm.id and m.is_college_primary),
    'is_my_college', exists (
      select 1 from public.community_members mine
      where mine.community_id = cm.id and mine.user_id = auth.uid() and mine.is_college_primary
    )
  ) order by cl.name), '[]'::jsonb)
  from public.colleges cl
  join public.communities cm on cm.college_id = cl.id
  where cl.is_active
    and (_search is null or cl.name ilike '%' || _search || '%')
$$;
grant execute on function public.list_colleges(text) to anon, authenticated;

create or replace function public.get_community(_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', c.id,
    'slug', c.slug,
    'name', c.name,
    'description', c.description,
    'emoji', c.emoji,
    'color', c.color,
    'kind', c.kind,
    'college_id', c.college_id,
    'created_at', c.created_at,
    'members', (select count(*) from public.community_members m where m.community_id = c.id and (c.kind = 'public' or m.is_college_primary)),
    'my_role', public.community_role_of(c.id, auth.uid()),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'body', r.body) order by r.position), '[]'::jsonb) from public.community_rules r where r.community_id = c.id),
    'member_list', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'role', m.role, 'username', p.username, 'display_name', p.display_name, 'emoji', p.avatar_emoji, 'color', p.avatar_color) order by m.role, m.created_at), '[]'::jsonb)
      from (select * from public.community_members where community_id = c.id and (c.kind = 'public' or is_college_primary) order by role, created_at limit 100) m
      join public.profiles p on p.id = m.user_id)
  )
  from public.communities c
  where c.slug = _slug and (c.kind = 'public' or public.is_college_member(c.id))
$$;
grant execute on function public.get_community(text) to anon, authenticated;

create or replace function public.can_access_community(_community uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.communities c
    where c.id = _community
      and (c.kind = 'public' or public.is_college_member(c.id))
  )
$$;
grant execute on function public.can_access_community(uuid) to anon, authenticated;

drop policy "communities readable" on public.communities;
create policy "communities readable" on public.communities for select using (
  kind = 'public' or public.is_college_member(id)
);

drop policy "communities owner update" on public.communities;
create policy "communities owner update" on public.communities for update to authenticated using (
  public.has_role(auth.uid(), 'admin')
  or (public.community_role_of(id, auth.uid()) = 'owner' and public.can_access_community(id))
);

drop policy "communities owner delete" on public.communities;
create policy "communities owner delete" on public.communities for delete to authenticated using (
  public.has_role(auth.uid(), 'admin')
  or (public.community_role_of(id, auth.uid()) = 'owner' and public.can_access_community(id))
);

drop policy "leave or mod remove" on public.community_members;
create policy "leave or mod remove" on public.community_members for delete to authenticated using (
  (user_id = auth.uid() and role <> 'owner')
  or (
    role = 'member'
    and public.is_community_mod(community_id, auth.uid())
    and public.can_access_community(community_id)
  )
);

drop policy "owner sets roles" on public.community_members;
create policy "owner sets roles" on public.community_members for update to authenticated
  using (
    public.community_role_of(community_id, auth.uid()) = 'owner'
    and public.can_access_community(community_id)
    and user_id <> auth.uid()
  )
  with check (
    role in ('moderator','member')
    and public.community_role_of(community_id, auth.uid()) = 'owner'
    and public.can_access_community(community_id)
    and user_id <> auth.uid()
  );

drop policy "rules owner manage" on public.community_rules;
create policy "rules owner manage" on public.community_rules for all to authenticated
  using (
    public.community_role_of(community_id, auth.uid()) = 'owner'
    and public.can_access_community(community_id)
  )
  with check (
    public.community_role_of(community_id, auth.uid()) = 'owner'
    and public.can_access_community(community_id)
  );

drop policy "own posts insert" on public.posts;
create policy "own posts insert" on public.posts for insert to authenticated with check (
  auth.uid() = author_id and (
    community_id is null
    or exists (
      select 1 from public.communities c
      where c.id = community_id and (
        (c.kind = 'public' and public.community_role_of(c.id, auth.uid()) is not null)
        or (c.kind = 'college' and public.is_college_member(c.id))
      )
    )
  )
);

drop policy "own posts delete" on public.posts;
create policy "own posts delete" on public.posts for delete to authenticated using (
  auth.uid() = author_id
  or public.has_role(auth.uid(), 'admin')
  or (
    community_id is not null
    and public.is_community_mod(community_id, auth.uid())
    and public.can_access_community(community_id)
  )
);

drop policy "own comments delete" on public.comments;
create policy "own comments delete" on public.comments for delete to authenticated using (
  auth.uid() = author_id
  or public.has_role(auth.uid(), 'admin')
  or exists (
    select 1 from public.posts p
    where p.id = post_id
      and p.community_id is not null
      and public.is_community_mod(p.community_id, auth.uid())
      and public.can_access_community(p.community_id)
  )
);

create or replace function public.list_communities(_search text default null, _mine boolean default false)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.members desc, x.name), '[]'::jsonb) from (
    select c.id, c.slug, c.name, c.description, c.emoji, c.color, c.kind, c.college_id,
      (select count(*) from public.community_members m where m.community_id = c.id and (c.kind = 'public' or m.is_college_primary)) as members,
      public.community_role_of(c.id, auth.uid()) as my_role
    from public.communities c
    where (c.kind = 'public' or public.is_college_member(c.id))
      and (_search is null or c.name ilike '%' || _search || '%' or c.description ilike '%' || _search || '%')
      and (
        not _mine
        or (c.kind = 'public' and public.community_role_of(c.id, auth.uid()) is not null)
        or (c.kind = 'college' and public.is_college_member(c.id))
      )
  ) x
$$;
grant execute on function public.list_communities(text, boolean) to anon, authenticated;

drop policy "members readable" on public.community_members;
create policy "members visible to community" on public.community_members for select using (
  user_id = auth.uid()
  or exists (select 1 from public.communities c where c.id = community_id and c.kind = 'public')
  or public.is_college_member(community_id)
);

drop policy "rules readable" on public.community_rules;
create policy "rules visible to community" on public.community_rules for select using (
  public.can_access_community(community_id)
);

drop policy "own comments insert" on public.comments;
create policy "own comments insert" on public.comments for insert to authenticated with check (
  auth.uid() = author_id and public.can_access_post(post_id)
);

drop policy "options readable" on public.poll_options;
create policy "options readable" on public.poll_options for select using (
  public.can_access_post(post_id)
);

drop policy "own votes insert" on public.poll_votes;
create policy "own votes insert" on public.poll_votes for insert to authenticated with check (
  auth.uid() = user_id and public.can_access_post(post_id)
);

drop policy "own reactions insert" on public.reactions;
create policy "own reactions insert" on public.reactions for insert to authenticated with check (
  auth.uid() = user_id and public.can_access_post(post_id)
);

drop policy "own saves" on public.saved_posts;
create policy "own saves read" on public.saved_posts for select to authenticated using (
  auth.uid() = user_id
);
create policy "own saves insert" on public.saved_posts for insert to authenticated with check (
  auth.uid() = user_id and public.can_access_post(post_id)
);
create policy "own saves delete" on public.saved_posts for delete to authenticated using (
  auth.uid() = user_id
);

create or replace function public.get_posts(
  _mode text default 'latest', _hashtag text default null, _author text default null,
  _post_id uuid default null, _type text default null, _search text default null,
  _limit int default 30, _before timestamptz default null, _community text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); result jsonb;
begin
  with base as (
    select p.* from public.posts p
    left join public.profiles ap on ap.id = p.author_id
    left join public.communities cm on cm.id = p.community_id
    where not p.is_hidden
      and (
        p.community_id is null
        or cm.kind = 'public'
        or (
          cm.kind = 'college'
          and public.is_college_member(cm.id)
          and (_post_id is not null or _community = cm.slug or _mode = 'college')
        )
      )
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
      and (_mode <> 'college' or exists (
        select 1 from public.community_members m
        where m.user_id = me and m.community_id = p.community_id and m.is_college_primary
      ))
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
end
$$;
grant execute on function public.get_posts(text, text, text, uuid, text, text, integer, timestamptz, text) to anon, authenticated;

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
  where c.post_id = _post_id and public.can_access_post(_post_id)
$$;
grant execute on function public.get_comments(uuid) to anon, authenticated;

create or replace function public.trending_hashtags(_limit int default 8)
returns table(tag text, uses bigint) language sql stable security definer set search_path = public as $$
  select t.tag, count(*) from public.posts p
  left join public.communities c on c.id = p.community_id
  cross join lateral unnest(p.hashtags) as t(tag)
  where p.created_at > now() - interval '14 days'
    and not p.is_hidden
    and (p.community_id is null or c.kind = 'public')
  group by t.tag order by count(*) desc limit _limit
$$;
grant execute on function public.trending_hashtags(integer) to anon, authenticated;

create or replace function public.profile_stats(_username text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'followers', (select count(*) from public.follows where following_id = p.id),
    'following', (select count(*) from public.follows where follower_id = p.id),
    'posts', (
      select count(*) from public.posts po
      left join public.communities c on c.id = po.community_id
      where po.author_id = p.id and not po.is_anonymous
        and (po.community_id is null or c.kind = 'public')
    ),
    'is_following', exists (select 1 from public.follows where follower_id = auth.uid() and following_id = p.id)
  ) from public.profiles p where p.username = _username
$$;
grant execute on function public.profile_stats(text) to anon, authenticated;
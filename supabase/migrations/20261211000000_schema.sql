-- Radar Lomba: tables, rules and row level security.
--
-- Every rule the app shows in the UI is enforced here as well, so a client
-- that skips the UI still cannot break it:
--   * one team per competition            unique (profile_id, competition_id) on team_members
--   * commitment hours across teams       team_members insert trigger (free_hours)
--   * a team is full at the max size      team_members insert trigger + status update
--   * contacts only for teammates         profile_contacts RLS (shares_team)
--   * only the owner removes members      kick_member(); removed people land in team_kicks
--   * removed people cannot come back     join_blocker() and the team_members trigger
--   * no invites or joins after deadline  join_blocker(), send_invite(), send_join()
--   * student-added competitions          competitions RLS: author (or admin) edits
--   * admin role                          profiles.role, only changeable from the SQL editor
--
-- Writes to teams, members, requests and notices go through the security
-- definer functions at the bottom of this file. Clients have no insert
-- policy on those tables.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 50),
  avatar_id int not null default 1 check (avatar_id between 1 and 10),
  major text not null default '' check (char_length(major) <= 60),
  campus text not null default '' check (char_length(campus) <= 80),
  entry_year int not null default 2024 check (entry_year between 1990 and 2100),
  skills text[] not null default '{}' check (cardinality(skills) <= 25),
  bio text not null default '' check (char_length(bio) <= 160),
  commitment_hours_per_week int not null default 8 check (commitment_hours_per_week between 0 and 60),
  commitment_goal text not null default 'finalist' check (commitment_goal in ('just_experience', 'finalist', 'win')),
  data_consent boolean not null default false,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now()
);

-- Contacts live apart from the profile so RLS can hide them from non-teammates.
create table public.profile_contacts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  whatsapp text not null default '' check (char_length(whatsapp) <= 16),
  instagram text check (char_length(instagram) <= 30),
  linkedin text check (char_length(linkedin) <= 100)
);

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('Achievement', 'Project', 'Publication', 'Experience')),
  title text not null check (char_length(title) between 1 and 120),
  year int not null check (year between 1990 and 2100),
  link text not null check (link ~ '^https?://' and char_length(link) <= 200),
  created_at timestamptz not null default now()
);

create table public.competitions (
  id text primary key default ('c-' || substr(md5(gen_random_uuid()::text), 1, 10)),
  name text not null check (char_length(name) between 3 and 120),
  organizer text not null default '' check (char_length(organizer) <= 300),
  category text not null check (category in ('Tech', 'Business', 'Design', 'Media & film', 'Writing & research', 'Debate & speaking', 'Islamic studies', 'Law & social', 'Others')),
  subcategory text not null default '' check (char_length(subcategory) <= 60),
  link text not null check (link ~ '^https?://' and char_length(link) <= 300),
  registration_deadline timestamptz not null,
  min_team_size int not null check (min_team_size >= 1),
  max_team_size int not null check (max_team_size >= min_team_size and max_team_size <= 20),
  requirements text not null default '' check (char_length(requirements) <= 600),
  rewards text[] not null default '{}' check (cardinality(rewards) <= 10),
  student_added boolean not null default false,
  hidden boolean not null default false,
  poster text check (poster is null or poster ~ '^https?://'),
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  competition_id text not null references public.competitions (id) on delete cascade,
  owner_id uuid not null references public.profiles (id),
  title text not null check (char_length(title) between 1 and 30),
  icon_id int not null default 1 check (icon_id between 1 and 10),
  needed_roles text[] not null default '{}' check (cardinality(needed_roles) <= 25),
  min_hours_per_week int not null check (min_hours_per_week between 0 and 60),
  goal text not null check (goal in ('just_experience', 'finalist', 'win')),
  description text not null default '' check (char_length(description) <= 200),
  group_link text not null default '' check (
    group_link = ''
    or group_link ~ '^https://(chat\.whatsapp\.com|t\.me|telegram\.me|discord\.gg|discord\.com/invite)/\S+$'
  ),
  status text not null default 'open' check (status in ('open', 'full', 'closed')),
  questions text[] not null default '{}' check (cardinality(questions) <= 3),
  created_at timestamptz not null default now()
);
create index teams_competition_idx on public.teams (competition_id);
create index teams_owner_idx on public.teams (owner_id);

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- Copied from the team by a trigger, so "one team per competition" is a plain unique constraint.
  competition_id text not null,
  roles text[] not null default '{}',
  joined_at timestamptz not null default now(),
  primary key (team_id, profile_id),
  constraint one_team_per_competition unique (profile_id, competition_id)
);
create index team_members_profile_idx on public.team_members (profile_id);

-- People the owner removed. They cannot request or be invited to that team again.
create table public.team_kicks (
  team_id uuid not null references public.teams (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (team_id, profile_id)
);

-- Invites (team -> person) and join requests (person -> team owner).
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('invite', 'join')),
  -- The person who would join the team.
  person_id uuid generated always as (case when type = 'invite' then to_id else from_id end) stored,
  roles text[] not null default '{}',
  message text not null default '' check (char_length(message) <= 300),
  answers text[] not null default '{}' check (cardinality(answers) <= 3),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  dismissed_by uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_id <> to_id)
);
create index requests_from_idx on public.requests (from_id);
create index requests_to_idx on public.requests (to_id);
-- One pending invite or request per person and team.
create unique index requests_one_pending on public.requests (team_id, person_id) where status = 'pending';

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  to_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('accepted', 'declined', 'left', 'full', 'kicked')),
  -- No foreign key: the notice stays after its team is deleted.
  team_id uuid not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index notices_to_idx on public.notices (to_id);

create table public.saved (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  competition_id text not null references public.competitions (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, competition_id)
);

-- ---------------------------------------------------------------------------
-- Helpers (security definer so RLS policies can call them without recursion)
-- ---------------------------------------------------------------------------

create function public.is_admin(uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = uid and role = 'admin');
$$;

create function public.is_team_member(tid uuid, uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from team_members where team_id = tid and profile_id = uid);
$$;

create function public.shares_team(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_members m1
    join team_members m2 on m2.team_id = m1.team_id
    where m1.profile_id = a and m2.profile_id = b
  );
$$;

-- Hours used by teams whose competition is still open. A closed competition stops using hours.
create function public.used_hours(uid uuid, except_team uuid default null) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(t.min_hours_per_week), 0)::int
  from team_members m
  join teams t on t.id = m.team_id
  join competitions c on c.id = t.competition_id
  where m.profile_id = uid
    and c.registration_deadline >= now()
    and t.id is distinct from except_team;
$$;

create function public.free_hours(uid uuid, except_team uuid default null) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, coalesce((select commitment_hours_per_week from profiles where id = uid), 0) - used_hours(uid, except_team));
$$;

-- Why a person cannot join this team right now, or null if they can.
-- Same checks and messages as joinBlocker() in src/lib/matching.ts.
create function public.join_blocker(tid uuid, uid uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  t teams;
  c competitions;
  existing text;
  free int;
begin
  select * into t from teams where id = tid;
  if not found then return 'Team not found.'; end if;
  select * into c from competitions where id = t.competition_id;
  if t.status <> 'open' then return 'This team is not taking new members.'; end if;
  if c.registration_deadline < now() then return 'Registration for this competition has closed.'; end if;
  if exists (select 1 from team_kicks where team_id = tid and profile_id = uid) then
    return 'The team owner removed you from this team.';
  end if;
  if is_admin(uid) then return 'Admin accounts cannot join teams.'; end if;
  select t2.title into existing
  from team_members m join teams t2 on t2.id = m.team_id
  where m.profile_id = uid and m.competition_id = t.competition_id
  limit 1;
  if existing is not null then
    return format('You''re already in %s for this competition. One team per competition.', existing);
  end if;
  free := free_hours(uid);
  if free < t.min_hours_per_week then
    return format('You have %s h/week free across your other teams. This team needs at least %s h.', free, t.min_hours_per_week);
  end if;
  if (select count(*) from team_members where team_id = tid) >= c.max_team_size then
    return 'This team is full.';
  end if;
  return null;
end;
$$;

-- "You're ..." -> "They're ..." for messages about someone else.
create function public.third_person(msg text) returns text
language sql immutable as $$
  select replace(replace(msg, 'You''re', 'They''re'), 'You have', 'They have');
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- New auth user: create the profile from the sign-up form (user metadata).
-- Users created without that data (for example in the dashboard) get no
-- profile and finish it in the app's onboarding.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if coalesce(meta ->> 'full_name', '') = '' then
    return new;
  end if;
  begin
    insert into profiles (id, full_name, avatar_id, major, campus, entry_year, skills, bio,
                          commitment_hours_per_week, commitment_goal, data_consent)
    values (
      new.id,
      left(meta ->> 'full_name', 50),
      coalesce((meta ->> 'avatar_id')::int, 1),
      left(coalesce(meta ->> 'major', ''), 60),
      left(coalesce(meta ->> 'campus', ''), 80),
      coalesce((meta ->> 'entry_year')::int, extract(year from now())::int),
      coalesce(array(select jsonb_array_elements_text(meta -> 'skills')), '{}'),
      left(coalesce(meta ->> 'bio', ''), 160),
      coalesce((meta ->> 'commitment_hours_per_week')::int, 8),
      coalesce(meta ->> 'commitment_goal', 'finalist'),
      coalesce((meta ->> 'data_consent')::boolean, false)
    );
    insert into profile_contacts (profile_id, whatsapp, instagram, linkedin)
    values (new.id, left(coalesce(meta ->> 'whatsapp', ''), 16), nullif(left(meta ->> 'instagram', 30), ''), nullif(left(meta ->> 'linkedin', 100), ''));
  exception when others then
    -- Never block the sign-up itself. The app asks for the profile again.
    raise warning 'handle_new_user: profile not created for %: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profiles: clients cannot make themselves admin or drop hours below what their teams use.
create function public.guard_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.role := 'student';
    else
      new.id := old.id;
      new.role := old.role;
      new.created_at := old.created_at;
      if new.commitment_hours_per_week < used_hours(new.id) then
        raise exception 'Your teams already use % h/week. Leave a team before lowering your hours.', used_hours(new.id);
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_profile before insert or update on public.profiles
  for each row execute function public.guard_profile();

-- Competitions: who added it and whether it is student-added are set by the server.
create function public.guard_competition() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.added_by := auth.uid();
      new.student_added := not is_admin();
      new.created_at := now();
      if not is_admin() then new.hidden := false; end if;
      if new.registration_deadline < now() then
        raise exception 'The registration deadline has already passed.';
      end if;
    else
      new.id := old.id;
      new.added_by := old.added_by;
      new.student_added := old.student_added;
      new.created_at := old.created_at;
      if not is_admin() then new.hidden := old.hidden; end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_competition before insert or update on public.competitions
  for each row execute function public.guard_competition();

-- Teams: owners edit their own team. Owner, competition and "full" stay server-controlled.
create function public.guard_team() returns trigger
language plpgsql set search_path = public as $$
declare
  members int;
  max_size int;
begin
  if current_user in ('authenticated', 'anon') then
    new.id := old.id;
    new.owner_id := old.owner_id;
    new.competition_id := old.competition_id;
    new.created_at := old.created_at;
    if new.status is distinct from old.status then
      if new.status not in ('open', 'closed') then
        raise exception 'A team turns full on its own when it reaches the maximum size.';
      end if;
    end if;
  end if;
  -- Re-opening a team that is at the maximum size keeps it full.
  if new.status = 'open' then
    select count(*) into members from team_members where team_id = new.id;
    select max_team_size into max_size from competitions where id = new.competition_id;
    if members >= max_size then new.status := 'full'; end if;
  end if;
  return new;
end;
$$;

create trigger guard_team before update on public.teams
  for each row execute function public.guard_team();

-- Team members: every join path (create, accept invite, accept join) passes here.
create function public.check_member_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t teams;
  c competitions;
  existing text;
  free int;
begin
  -- Lock the team so two accepts at once cannot overfill it.
  select * into t from teams where id = new.team_id for update;
  if not found then raise exception 'Team not found.'; end if;
  select * into c from competitions where id = t.competition_id;
  new.competition_id := t.competition_id;
  new.joined_at := now();

  if c.registration_deadline < now() then
    raise exception 'Registration for this competition has closed.';
  end if;
  if exists (select 1 from team_kicks where team_id = t.id and profile_id = new.profile_id) then
    raise exception 'The team owner removed you from this team.';
  end if;
  if is_admin(new.profile_id) then
    raise exception 'Admin accounts cannot join teams.';
  end if;
  select t2.title into existing
  from team_members m join teams t2 on t2.id = m.team_id
  where m.profile_id = new.profile_id and m.competition_id = t.competition_id
  limit 1;
  if existing is not null then
    raise exception 'You''re already in % for this competition. One team per competition.', existing;
  end if;
  -- The owner creating the team is its first member; everyone else needs an open team and enough hours.
  if new.profile_id <> t.owner_id or exists (select 1 from team_members where team_id = t.id) then
    if t.status <> 'open' then
      raise exception 'This team is not taking new members.';
    end if;
    free := free_hours(new.profile_id);
    if free < t.min_hours_per_week then
      raise exception 'You have % h/week free across your other teams. This team needs at least % h.', free, t.min_hours_per_week;
    end if;
  end if;
  if (select count(*) from team_members where team_id = t.id) >= c.max_team_size then
    raise exception 'This team is full.';
  end if;
  return new;
end;
$$;

create trigger check_member_insert before insert on public.team_members
  for each row execute function public.check_member_insert();

-- After a join: mark the team full at the maximum size and tell everyone.
create function public.after_member_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t teams;
  max_size int;
begin
  select * into t from teams where id = new.team_id;
  select max_team_size into max_size from competitions where id = t.competition_id;
  if t.status = 'open' and (select count(*) from team_members where team_id = t.id) >= max_size then
    update teams set status = 'full' where id = t.id;
    insert into notices (to_id, kind, team_id, text)
    select m.profile_id, 'full', t.id, format('%s is full. Your team is ready.', t.title)
    from team_members m where m.team_id = t.id;
  end if;
  return null;
end;
$$;

create trigger after_member_insert after insert on public.team_members
  for each row execute function public.after_member_insert();

-- After someone leaves or is removed: delete an empty team, hand over
-- ownership to the longest-standing member, and re-open a full team.
create function public.after_member_delete() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t teams;
  next_owner uuid;
begin
  select * into t from teams where id = old.team_id;
  if not found then return null; end if; -- the team itself is being deleted
  if not exists (select 1 from team_members where team_id = t.id) then
    delete from teams where id = t.id;
    return null;
  end if;
  if t.owner_id = old.profile_id then
    select profile_id into next_owner from team_members where team_id = t.id order by joined_at, profile_id limit 1;
    update teams set owner_id = next_owner where id = t.id;
  end if;
  if t.status = 'full' then
    update teams set status = 'open' where id = t.id;
  end if;
  return null;
end;
$$;

create trigger after_member_delete after delete on public.team_members
  for each row execute function public.after_member_delete();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.profile_contacts enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.competitions enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_kicks enable row level security;
alter table public.requests enable row level security;
alter table public.notices enable row level security;
alter table public.saved enable row level security;

-- Profiles: signed-in students can see each other (name, roles, hours, goal). Contacts are separate.
create policy "profiles: signed in can read" on public.profiles
  for select to authenticated using (true);
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Contacts: only yourself and people in the same team.
create policy "contacts: self or teammate" on public.profile_contacts
  for select to authenticated using (profile_id = auth.uid() or shares_team(profile_id, auth.uid()));
create policy "contacts: insert own" on public.profile_contacts
  for insert to authenticated with check (profile_id = auth.uid());
create policy "contacts: update own" on public.profile_contacts
  for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "portfolio: signed in can read" on public.portfolio_items
  for select to authenticated using (true);
create policy "portfolio: insert own" on public.portfolio_items
  for insert to authenticated with check (profile_id = auth.uid());
create policy "portfolio: delete own" on public.portfolio_items
  for delete to authenticated using (profile_id = auth.uid());

-- Competitions: anyone can read (hidden ones are filtered out in the student UI).
create policy "competitions: anyone can read" on public.competitions
  for select to anon, authenticated using (true);
create policy "competitions: signed in can add" on public.competitions
  for insert to authenticated with check (added_by = auth.uid());
-- Student-added: only the author edits it. Official ones: admins only. Admins can edit everything.
create policy "competitions: author or admin edits" on public.competitions
  for update to authenticated
  using (is_admin() or (student_added and added_by = auth.uid()))
  with check (is_admin() or (student_added and added_by = auth.uid()));
-- Students delete their own entry only while it has no teams. Admins delete any (teams go with it).
create policy "competitions: author without teams or admin deletes" on public.competitions
  for delete to authenticated
  using (is_admin() or (student_added and added_by = auth.uid() and not exists (select 1 from teams t where t.competition_id = competitions.id)));

create policy "teams: signed in can read" on public.teams
  for select to authenticated using (true);
create policy "teams: owner edits" on public.teams
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "members: signed in can read" on public.team_members
  for select to authenticated using (true);

create policy "kicks: team members and the removed person" on public.team_kicks
  for select to authenticated using (profile_id = auth.uid() or is_team_member(team_id));

create policy "requests: sender and receiver" on public.requests
  for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());

create policy "notices: own" on public.notices
  for select to authenticated using (to_id = auth.uid());
create policy "notices: delete own" on public.notices
  for delete to authenticated using (to_id = auth.uid());

create policy "saved: own" on public.saved
  for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Actions (RPC). Each one checks the caller and the rules, then writes.
-- ---------------------------------------------------------------------------

create function public.require_student() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from profiles where id = me) then raise exception 'Create your profile first.'; end if;
  if is_admin(me) then raise exception 'Admin accounts only manage competitions.'; end if;
  return me;
end;
$$;

create function public.create_team(
  p_competition_id text,
  p_title text,
  p_icon_id int,
  p_my_roles text[],
  p_needed_roles text[],
  p_min_hours int,
  p_goal text,
  p_description text default '',
  p_group_link text default '',
  p_questions text[] default '{}'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_student();
  c competitions;
  existing text;
  tid uuid;
begin
  select * into c from competitions where id = p_competition_id;
  if not found then raise exception 'Competition not found.'; end if;
  if c.registration_deadline < now() then raise exception 'Registration for this competition has closed.'; end if;
  select t.title into existing from team_members m join teams t on t.id = m.team_id
  where m.profile_id = me and m.competition_id = c.id limit 1;
  if existing is not null then
    raise exception 'You''re already in % for this competition.', existing;
  end if;
  insert into teams (competition_id, owner_id, title, icon_id, needed_roles, min_hours_per_week, goal, description, group_link, questions)
  values (c.id, me, trim(p_title), p_icon_id, coalesce(p_needed_roles, '{}'), p_min_hours, p_goal,
          trim(coalesce(p_description, '')), trim(coalesce(p_group_link, '')), coalesce(p_questions, '{}'))
  returning id into tid;
  insert into team_members (team_id, profile_id, competition_id, roles)
  values (tid, me, c.id, coalesce(p_my_roles, '{}'));
  return tid;
end;
$$;

create function public.send_invite(p_team uuid, p_to uuid, p_roles text[], p_message text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_student();
  t teams;
  blocker text;
  rid uuid;
begin
  select * into t from teams where id = p_team;
  if not found then raise exception 'Team not found.'; end if;
  if not is_team_member(p_team, me) then raise exception 'Only team members can invite people.'; end if;
  if t.status <> 'open' then raise exception 'This team is full or closed.'; end if;
  if not exists (select 1 from profiles where id = p_to and data_consent) then
    raise exception 'This student is not available for invites.';
  end if;
  if exists (select 1 from requests where team_id = p_team and person_id = p_to and status = 'pending') then
    raise exception 'Invite already sent, or they already asked to join. Check your inbox.';
  end if;
  blocker := join_blocker(p_team, p_to);
  if blocker is not null then raise exception '%', third_person(blocker); end if;
  insert into requests (team_id, from_id, to_id, type, roles, message)
  values (p_team, me, p_to, 'invite', coalesce(p_roles, '{}'), left(trim(coalesce(p_message, '')), 300))
  returning id into rid;
  return rid;
end;
$$;

create function public.send_join(p_team uuid, p_roles text[], p_message text default '', p_answers text[] default '{}') returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := require_student();
  t teams;
  blocker text;
  rid uuid;
  i int;
begin
  select * into t from teams where id = p_team;
  if not found then raise exception 'Team not found.'; end if;
  if cardinality(coalesce(p_roles, '{}')) = 0 then raise exception 'Pick at least one role.'; end if;
  for i in 1 .. cardinality(t.questions) loop
    if coalesce(trim(p_answers[i]), '') = '' then raise exception 'Answer the team''s questions.'; end if;
  end loop;
  blocker := join_blocker(p_team, me);
  if blocker is not null then raise exception '%', blocker; end if;
  if exists (select 1 from requests where team_id = p_team and person_id = me and status = 'pending') then
    raise exception 'You already sent a request to this team, or they invited you. Check your inbox.';
  end if;
  insert into requests (team_id, from_id, to_id, type, roles, message, answers)
  values (p_team, me, t.owner_id, 'join', p_roles, left(trim(coalesce(p_message, '')), 300),
          case when cardinality(t.questions) > 0
               then array(select left(trim(a), 200) from unnest(p_answers[1:cardinality(t.questions)]) a)
               else '{}' end)
  returning id into rid;
  return rid;
end;
$$;

-- Accept or decline. Returns {"ok": true, "team_id": ...} or {"ok": false, "error": ...}.
-- A failed accept still records the decline, so the sender is never left waiting.
create function public.respond_request(p_id uuid, p_accept boolean, p_answers text[] default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r requests;
  t teams;
  answerer_name text;
  blocker text;
  i int;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select * into r from requests where id = p_id for update;
  if not found or r.to_id <> me then raise exception 'Request not found.'; end if;
  if r.status <> 'pending' then raise exception 'This invitation is no longer pending.'; end if;
  select * into t from teams where id = r.team_id;
  if not found then raise exception 'Team not found.'; end if;
  select full_name into answerer_name from profiles where id = me;

  if not p_accept then
    update requests set status = 'declined', responded_at = now() where id = r.id;
    insert into notices (to_id, kind, team_id, text)
    values (r.from_id, 'declined', t.id,
      case when r.type = 'invite' then format('%s declined your invite to %s', answerer_name, t.title)
           else format('%s declined your request to join', t.title) end);
    return jsonb_build_object('ok', true, 'team_id', t.id);
  end if;

  if r.type = 'invite' then
    for i in 1 .. cardinality(t.questions) loop
      if coalesce(trim(p_answers[i]), '') = '' then raise exception 'Answer the team''s questions first.'; end if;
    end loop;
    if cardinality(t.questions) > 0 then
      update requests set answers = array(select left(trim(a), 200) from unnest(p_answers[1:cardinality(t.questions)]) a) where id = r.id;
    end if;
  end if;

  blocker := join_blocker(t.id, r.person_id);
  if blocker is null then
    begin
      insert into team_members (team_id, profile_id, competition_id, roles) values (t.id, r.person_id, t.competition_id, r.roles);
    exception when others then
      blocker := sqlerrm;
    end;
  end if;

  if blocker is not null then
    update requests set status = 'declined', responded_at = now() where id = r.id;
    insert into notices (to_id, kind, team_id, text)
    values (r.from_id, 'declined', t.id,
      case when r.type = 'invite' then format('%s could not join %s: %s', answerer_name, t.title, third_person(blocker))
           else format('Your request to join %s could not be completed: %s', t.title, blocker) end);
    return jsonb_build_object('ok', false, 'error',
      case when r.type = 'join' then third_person(blocker) else blocker end);
  end if;

  update requests set status = 'accepted', responded_at = now() where id = r.id;
  -- Close the person's other pending invites and requests for the same competition.
  update requests q set status = 'declined', responded_at = now()
  from teams t2
  where q.team_id = t2.id and t2.competition_id = t.competition_id
    and q.person_id = r.person_id and q.status = 'pending' and q.id <> r.id;
  insert into notices (to_id, kind, team_id, text)
  values (r.from_id, 'accepted', t.id,
    case when r.type = 'invite' then format('%s accepted your invite to %s', answerer_name, t.title)
         else format('%s accepted your request to join', t.title) end);
  return jsonb_build_object('ok', true, 'team_id', t.id);
end;
$$;

create function public.leave_team(p_team uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  t teams;
  my_name text;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  delete from team_members where team_id = p_team and profile_id = me;
  if not found then raise exception 'You are not in this team.'; end if;
  select * into t from teams where id = p_team; -- owner and status already updated by the trigger
  if not found then return; end if;             -- last one out: the team was deleted
  if t.status = 'closed' then
    update teams set status = 'open' where id = t.id;
  end if;
  select full_name into my_name from profiles where id = me;
  insert into notices (to_id, kind, team_id, text)
  values (t.owner_id, 'left', t.id, format('%s left %s. The slot is open again.', my_name, t.title));
end;
$$;

create function public.kick_member(p_team uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  t teams;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select * into t from teams where id = p_team;
  if not found then raise exception 'Team not found.'; end if;
  if t.owner_id <> me then raise exception 'Only the team owner can remove members.'; end if;
  if p_profile = me then raise exception 'You can''t remove yourself. Use Leave team.'; end if;
  delete from team_members where team_id = p_team and profile_id = p_profile;
  if not found then raise exception 'That person is not in the team.'; end if;
  insert into team_kicks (team_id, profile_id) values (p_team, p_profile) on conflict do nothing;
  update requests set status = 'declined', responded_at = now()
  where team_id = p_team and status = 'pending' and person_id = p_profile;
  insert into notices (to_id, kind, team_id, text)
  values (p_profile, 'kicked', p_team, format('You were removed from %s. Your slot in this competition is free again.', t.title));
end;
$$;

-- Clear a finished invite or request from your own inbox.
create function public.dismiss_request(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update requests set dismissed_by = array_append(dismissed_by, auth.uid())
  where id = p_id and status <> 'pending'
    and auth.uid() in (from_id, to_id)
    and not (auth.uid() = any (dismissed_by));
$$;

-- Delete the caller's account: leave every team (ownership passes on, empty teams go), then remove the user.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;
  delete from public.team_members where profile_id = me;
  delete from public.teams where owner_id = me;
  delete from auth.users where id = me;
end;
$$;

-- Only signed-in users call the actions. Helpers stay callable for RLS.
revoke execute on function
  public.create_team(text, text, int, text[], text[], int, text, text, text, text[]),
  public.send_invite(uuid, uuid, text[], text),
  public.send_join(uuid, text[], text, text[]),
  public.respond_request(uuid, boolean, text[]),
  public.leave_team(uuid),
  public.kick_member(uuid, uuid),
  public.dismiss_request(uuid),
  public.delete_my_account(),
  public.handle_new_user()
from public, anon;

grant execute on function
  public.create_team(text, text, int, text[], text[], int, text, text, text, text[]),
  public.send_invite(uuid, uuid, text[], text),
  public.send_join(uuid, text[], text, text[]),
  public.respond_request(uuid, boolean, text[]),
  public.leave_team(uuid),
  public.kick_member(uuid, uuid),
  public.dismiss_request(uuid),
  public.delete_my_account()
to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: the inbox and team pages update live.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.requests, public.notices, public.teams, public.team_members, public.competitions;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: competition posters (public bucket, each user writes to their own folder).
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posters', 'posters', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "posters: anyone can read" on storage.objects
  for select using (bucket_id = 'posters');
create policy "posters: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'posters' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "posters: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'posters' and (storage.foldername(name))[1] = auth.uid()::text);

-- Helpers are for RLS and the actions above, not for anonymous visitors.
revoke execute on function
  public.is_admin(uuid),
  public.is_team_member(uuid, uuid),
  public.shares_team(uuid, uuid),
  public.used_hours(uuid, uuid),
  public.free_hours(uuid, uuid),
  public.join_blocker(uuid, uuid),
  public.require_student()
from public, anon;
grant execute on function
  public.is_admin(uuid),
  public.is_team_member(uuid, uuid),
  public.shares_team(uuid, uuid),
  public.used_hours(uuid, uuid),
  public.free_hours(uuid, uuid),
  public.join_blocker(uuid, uuid),
  public.require_student()
to authenticated;

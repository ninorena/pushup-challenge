-- Push 1.0: people, circles, memberships, entries and cheers.
--
-- The browser never reads a table (D6). Row-level security is on for each table,
-- with no policy, and the browser roles have no table grants. All access goes
-- through the functions at the end of this file. Each one needs an invite code or
-- a person token. The functions are SECURITY DEFINER, so they run as their owner
-- and can read the tables. Each sets an empty search_path and names every table
-- with its schema, so a caller cannot swap in a table of their own.
--
-- Apply it with: node --env-file=.env tools/apply-sql.mjs supabase/migrations/0001_init.sql
-- or paste it into the SQL editor of the Supabase project.

create table public.people (
  id uuid primary key default gen_random_uuid(),
  -- The secret that the browser keeps (D7). 64 hex characters from two random UUIDs.
  token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  created_at timestamptz not null default now()
);

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  game text not null check (game in ('disc-golf', 'mountain')),
  -- The secret in the invite link. 20 hex characters.
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 20),
  -- A circle shows the entries of its members from this day (D9). A Monday (D21).
  start_date date not null,
  created_by uuid references public.people (id),
  created_at timestamptz not null default now()
);

create table public.memberships (
  circle_id uuid not null references public.circles (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  -- Unique in the circle, in any letter case (D8).
  name text not null check (char_length(name) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (circle_id, person_id)
);
create unique index memberships_name_in_circle on public.memberships (circle_id, lower(name));

create table public.entries (
  id bigint generated always as identity primary key,
  person_id uuid not null references public.people (id) on delete cascade,
  date date not null,
  reps integer not null check (reps between -2000 and 2000 and reps <> 0),
  exercise text not null default 'pushups' check (char_length(exercise) between 1 and 60),
  -- Made by the browser. A second save with the same id adds nothing (D13).
  client_id text not null unique check (char_length(client_id) between 8 and 80),
  created_at timestamptz not null default now()
);
create index entries_person_date on public.entries (person_id, date);

create table public.cheers (
  circle_id uuid not null references public.circles (id) on delete cascade,
  from_person uuid not null references public.people (id) on delete cascade,
  to_person uuid not null references public.people (id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 20),
  -- The day of the moment that was cheered.
  date date not null,
  created_at timestamptz not null default now(),
  unique (circle_id, from_person, to_person, kind, date),
  check (from_person <> to_person)
);

alter table public.people enable row level security;
alter table public.circles enable row level security;
alter table public.memberships enable row level security;
alter table public.entries enable row level security;
alter table public.cheers enable row level security;

revoke all on public.people, public.circles, public.memberships, public.entries, public.cheers from public, anon, authenticated;

-- Helpers. Not callable from the browser.

-- The person with this token. Raises "unknown_person" if there is none.
create function public._person(p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.people where token = p_token;
  if v_id is null then raise exception 'unknown_person'; end if;
  return v_id;
end $$;

-- A trimmed name of 1 to 40 characters. Raises "bad_name" otherwise.
create function public._clean_name(p_name text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := btrim(coalesce(p_name, ''));
begin
  if char_length(v) < 1 or char_length(v) > 40 then raise exception 'bad_name'; end if;
  return v;
end $$;

-- The Monday of this week in Pacific time.
create function public._this_monday() returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', (now() at time zone 'America/Los_Angeles'))::date
$$;

-- The circles of a person, for my_circles and the replies of create and join.
create function public._circles_of(p_person uuid) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
    'id', c.id, 'name', c.name, 'game', c.game, 'invite_code', c.invite_code,
    'start_date', c.start_date, 'my_name', m.name) order by m.joined_at), '[]'::json)
  from public.memberships m join public.circles c on c.id = m.circle_id
  where m.person_id = p_person
$$;

-- The browser functions.

-- Makes a circle and its first membership. With no token, makes a person.
-- Returns { token, circle: { id, invite_code, ... }, circles }.
create function public.create_circle(p_token text, p_name text, p_game text, p_my_name text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_person uuid;
  v_token text := p_token;
  v_circle public.circles;
begin
  if p_game not in ('disc-golf', 'mountain') then raise exception 'bad_game'; end if;
  if p_token is null or p_token = '' then
    insert into public.people default values returning id, token into v_person, v_token;
  else
    v_person := public._person(p_token);
  end if;
  insert into public.circles (name, game, start_date, created_by)
    values (public._clean_name(p_name), p_game, public._this_monday(), v_person)
    returning * into v_circle;
  insert into public.memberships (circle_id, person_id, name)
    values (v_circle.id, v_person, public._clean_name(p_my_name));
  return json_build_object('token', v_token,
    'circle', json_build_object('id', v_circle.id, 'name', v_circle.name, 'game', v_circle.game, 'invite_code', v_circle.invite_code, 'start_date', v_circle.start_date),
    'circles', public._circles_of(v_person));
end $$;

-- Adds a membership. With no token, makes a person. A person who is already a member
-- gets the same reply and nothing changes. With no name, a known person keeps the name
-- of their newest membership. Raises "unknown_circle", "name_taken" or "bad_name".
-- Returns { token, circle_id, name, circles }.
create function public.join_circle(p_invite_code text, p_name text, p_token text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_circle uuid;
  v_person uuid;
  v_token text := p_token;
  v_name text;
begin
  select id into v_circle from public.circles where invite_code = p_invite_code;
  if v_circle is null then raise exception 'unknown_circle'; end if;
  if p_token is null or p_token = '' then
    insert into public.people default values returning id, token into v_person, v_token;
  else
    v_person := public._person(p_token);
    select name into v_name from public.memberships where circle_id = v_circle and person_id = v_person;
    if v_name is not null then
      return json_build_object('token', v_token, 'circle_id', v_circle, 'name', v_name, 'circles', public._circles_of(v_person));
    end if;
  end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then
    select name into v_name from public.memberships where person_id = v_person order by joined_at desc limit 1;
  end if;
  v_name := public._clean_name(coalesce(v_name, p_name));
  begin
    insert into public.memberships (circle_id, person_id, name) values (v_circle, v_person, v_name);
  exception when unique_violation then
    raise exception 'name_taken';
  end;
  return json_build_object('token', v_token, 'circle_id', v_circle, 'name', v_name, 'circles', public._circles_of(v_person));
end $$;

-- The circles of a person: [{ id, name, game, invite_code, start_date, my_name }].
create function public.my_circles(p_token text) returns json
language sql stable security definer set search_path = '' as $$
  select public._circles_of(public._person(p_token))
$$;

-- What a member sees of a circle. Raises "unknown_circle" or "not_a_member".
-- Returns { circle, me, members: [name], entries: [{ name, date, reps, exercise }],
-- cheers: [{ by, to, kind, date }] }. Entries are from start_date, and each member's
-- tests from before it (D21). No name or entry of a person outside the circle.
create function public.circle_state(p_invite_code text, p_token text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  v_circle public.circles;
  v_person uuid := public._person(p_token);
  v_me text;
begin
  select * into v_circle from public.circles where invite_code = p_invite_code;
  if v_circle.id is null then raise exception 'unknown_circle'; end if;
  select name into v_me from public.memberships where circle_id = v_circle.id and person_id = v_person;
  if v_me is null then raise exception 'not_a_member'; end if;
  return json_build_object(
    'circle', json_build_object('id', v_circle.id, 'name', v_circle.name, 'game', v_circle.game, 'invite_code', v_circle.invite_code, 'start_date', v_circle.start_date),
    'me', v_me,
    'members', (select coalesce(json_agg(m.name order by lower(m.name)), '[]'::json) from public.memberships m where m.circle_id = v_circle.id),
    'entries', (select coalesce(json_agg(json_build_object('name', m.name, 'date', e.date, 'reps', e.reps, 'exercise', e.exercise) order by e.id), '[]'::json)
      from public.entries e join public.memberships m on m.person_id = e.person_id and m.circle_id = v_circle.id
      where e.date >= v_circle.start_date or e.exercise in ('pushups-max', 'pushups-target')),
    'cheers', (select coalesce(json_agg(json_build_object('by', f.name, 'to', t.name, 'kind', ch.kind, 'date', ch.date) order by ch.created_at), '[]'::json)
      from public.cheers ch
      join public.memberships f on f.person_id = ch.from_person and f.circle_id = ch.circle_id
      join public.memberships t on t.person_id = ch.to_person and t.circle_id = ch.circle_id
      where ch.circle_id = v_circle.id)
  );
end $$;

-- Adds one entry, with the limits of apps-script/Code.gs. A known client_id adds
-- nothing and still returns { ok: true } (D13).
create function public.log_entry(p_token text, p_date date, p_reps integer, p_exercise text, p_client_id text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_person uuid := public._person(p_token);
  v_exercise text := btrim(coalesce(p_exercise, 'pushups'));
begin
  if p_date is null or p_date < date '2026-01-01' or p_date > (now() at time zone 'America/Los_Angeles')::date + 1 then raise exception 'bad_date'; end if;
  if p_reps is null or p_reps = 0 or p_reps < -2000 or p_reps > 2000 then raise exception 'bad_reps'; end if;
  if v_exercise = '' or char_length(v_exercise) > 60 or v_exercise like 'cheer|%' then raise exception 'bad_exercise'; end if;
  insert into public.entries (person_id, date, reps, exercise, client_id)
    values (v_person, p_date, p_reps, v_exercise, p_client_id)
    on conflict (client_id) do nothing;
  return json_build_object('ok', true);
end $$;

-- Adds one cheer from a member to another member of the same circle. A second cheer
-- of the same moment adds nothing. Raises "not_a_member" or "unknown_name".
create function public.cheer(p_token text, p_circle_id uuid, p_to_name text, p_kind text, p_date date) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_person uuid := public._person(p_token);
  v_to uuid;
begin
  if not exists (select 1 from public.memberships where circle_id = p_circle_id and person_id = v_person) then raise exception 'not_a_member'; end if;
  select person_id into v_to from public.memberships where circle_id = p_circle_id and lower(name) = lower(btrim(p_to_name));
  if v_to is null or v_to = v_person then raise exception 'unknown_name'; end if;
  if p_kind is null or char_length(p_kind) not between 1 and 20 or p_date is null then raise exception 'bad_cheer'; end if;
  insert into public.cheers (circle_id, from_person, to_person, kind, date)
    values (p_circle_id, v_person, v_to, p_kind, p_date)
    on conflict do nothing;
  return json_build_object('ok', true);
end $$;

-- Only the six browser functions can be called with the public key.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_circle(text, text, text, text),
  public.join_circle(text, text, text),
  public.my_circles(text),
  public.circle_state(text, text),
  public.log_entry(text, date, integer, text, text),
  public.cheer(text, uuid, text, text, date)
to anon, authenticated;

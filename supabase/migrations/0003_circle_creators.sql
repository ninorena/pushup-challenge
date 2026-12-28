-- Nick, 2026-12-23: for now only Nick can create a circle. The others join with
-- an invite link. A person with can_create = true can create circles. Nobody has
-- it until someone sets it (tools/migrate-sheet.mjs --creator <name>, or SQL).
alter table public.people add column can_create boolean not null default false;

-- As in 0001, plus: the person must have a token and can_create. Raises "not_allowed".
create or replace function public.create_circle(p_token text, p_name text, p_game text, p_my_name text) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_person uuid;
  v_circle public.circles;
begin
  if p_game not in ('disc-golf', 'mountain') then raise exception 'bad_game'; end if;
  if p_token is null or p_token = '' then raise exception 'not_allowed'; end if;
  v_person := public._person(p_token);
  if not (select can_create from public.people where id = v_person) then raise exception 'not_allowed'; end if;
  insert into public.circles (name, game, start_date, created_by)
    values (public._clean_name(p_name), p_game, public._this_monday(), v_person)
    returning * into v_circle;
  insert into public.memberships (circle_id, person_id, name)
    values (v_circle.id, v_person, public._clean_name(p_my_name));
  return json_build_object('token', p_token,
    'circle', json_build_object('id', v_circle.id, 'name', v_circle.name, 'game', v_circle.game, 'invite_code', v_circle.invite_code, 'start_date', v_circle.start_date),
    'circles', public._circles_of(v_person));
end $$;

-- Whether the person can create a circle, so the page shows the form only to them.
-- An unknown token gives false.
create function public.can_create_circle(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select can_create from public.people where token = p_token), false)
$$;

revoke execute on function public.can_create_circle(text) from public, anon, authenticated;
grant execute on function public.can_create_circle(text) to anon, authenticated;

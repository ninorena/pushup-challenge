-- D26: the join page names the circle before the person joins.
--
-- circle_preview gives only the name and the game of the circle for an invite
-- code. It gives no member, no entry and no id, so the invite code shows no more
-- than the invite message already says. Raises "unknown_circle".
create function public.circle_preview(p_invite_code text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  v json;
begin
  select json_build_object('name', name, 'game', game) into v
    from public.circles where invite_code = p_invite_code;
  if v is null then raise exception 'unknown_circle'; end if;
  return v;
end $$;

-- A new function can be run by every role by default. Only the browser roles get it.
revoke execute on function public.circle_preview(text) from public, anon, authenticated;
grant execute on function public.circle_preview(text) to anon, authenticated;

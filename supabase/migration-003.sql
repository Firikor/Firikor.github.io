-- Elysium v3: the kit (look, stat points, tree nodes, skill levels, habits, titles, counters), god's gifts,
-- bottleneck XP cap, and the judge's call log. Run AFTER migration-002.sql. Safe to run twice.
alter table public.characters add column if not exists kit jsonb not null default '{}'::jsonb;
alter table public.characters alter column xp type bigint;

create or replace function public.elysium_xp_for(l int) returns bigint language sql immutable as $$
  select ceil(100 * (power(2.0, (l - 1) / 10.0) - 1) / (power(2.0, 0.1) - 1))::bigint
$$;

create or replace function public.elysium_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_owner boolean := lower(new.alias) = 'i de bez';
  schools text[] := array['Electromagnetic','Kinetic','Thermal','Chemistry','Antimatter','Healing','Manipulation','Demon'];
  storms int := coalesce((select (value->>'count')::int from public.world where key = 'storms'), 0);
  gifting boolean := coalesce(current_setting('elysium.gifting', true), '') = 'on';
  passed int[]; gate int; lvl int; k jsonb; alloc jsonb; body_sp int; spent int; total int; title_sp int; ceil_ int; s text; n int;
begin
  if tg_op = 'UPDATE' and lower(new.alias) <> lower(old.alias) then raise exception 'alias is permanent'; end if;
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    if not is_owner then
      new.species := old.species; new.origin := old.origin; new.affinity := old.affinity;
      if old.school2 is not null then new.school2 := old.school2; end if;
    end if;
    -- gifts come only from the god (through elysium_gift); a player can spend a godly gift but never add one
    if not gifting then
      new.kit := jsonb_set(coalesce(new.kit, '{}'::jsonb), '{gifts}', jsonb_build_object(
        'godly', greatest(0, least(coalesce((new.kit->'gifts'->>'godly')::int, 0), coalesce((old.kit->'gifts'->>'godly')::int, 0))),
        'eden', coalesce((old.kit->'gifts'->>'eden')::boolean, false)));
    end if;
  else
    new.kit := jsonb_set(coalesce(new.kit, '{}'::jsonb), '{gifts}', '{}'::jsonb);
  end if;
  if pg_column_size(new.kit) > 120000 then raise exception 'kit too large'; end if;

  if is_owner then
    new.level := 10000; new.species := 'God'; new.affinity := 'Divine';
    new.stats := '{"hp":99999,"mp":99999,"str":9999,"int":9999,"agi":9999}'::jsonb;
    new.skills := '[
      {"name":"Manifest into Reality","power":99999,"cost":0,"kind":"manifest","sovereign":true},
      {"name":"Black Hole Punch","power":250000,"cost":0,"kind":"blackhole","sovereign":true},
      {"name":"Deletion Protocol","power":999999999,"cost":0,"kind":"delete","sovereign":true},
      {"name":"Power Steal","power":50000,"cost":0,"kind":"steal","sovereign":true}
    ]'::jsonb;
    return new;
  end if;

  if not (new.affinity = any(schools)) then raise exception 'unknown magic type'; end if;
  if new.school2 is not null and (not (new.school2 = any(schools)) or new.school2 = new.affinity or storms < 1) then
    raise exception 'a second magic type needs a different school and at least one mana storm';
  end if;
  if not (
    (new.origin = 'Londonis Archipelago' and new.species in ('Human','Elf-kin','Mer-folk')) or
    (new.origin = 'The Main Continent' and new.species in ('Human','Giant','Elf-kin')) or
    (new.origin = 'The Leviathan King''s waters' and new.species in ('Mer-folk'))
  ) then raise exception 'that species cannot start there'; end if;

  -- level from XP, sealed at the next unpassed bottleneck (every 10th level)
  k := coalesce(new.kit, '{}'::jsonb);
  select coalesce(array_agg(x::int), '{}') into passed from jsonb_array_elements_text(coalesce(k->'passed', '[]'::jsonb)) x;
  new.xp := greatest(new.xp, 0);
  lvl := greatest(1, least(998, 1 + floor(10 * log(2.0, (1 + new.xp * (power(2.0, 0.1) - 1) / 100)::numeric) + 1e-9)::int));
  gate := ceil(lvl / 10.0)::int * 10; if gate < 10 then gate := 10; end if;
  while gate = any(passed) loop gate := gate + 10; end loop;
  if new.xp > public.elysium_xp_for(gate + 1) - 1 then new.xp := public.elysium_xp_for(gate + 1) - 1; end if;
  new.level := greatest(1, least(998, 1 + floor(10 * log(2.0, (1 + new.xp * (power(2.0, 0.1) - 1) / 100)::numeric) + 1e-9)::int));

  -- stat points: 5 per SP put into the body, each stat under its level ceiling
  alloc := coalesce(k->'alloc', '{}'::jsonb); body_sp := coalesce((k->>'bodySP')::int, 0); ceil_ := 3 * new.level + 5;
  if (select coalesce(sum(value::int), 0) from jsonb_each_text(alloc)) > body_sp * 5 then raise exception 'more stat points than SP allows'; end if;
  if exists (select 1 from jsonb_each_text(alloc) where value::int > ceil_ or value::int < 0) then raise exception 'a stat is past its ceiling'; end if;
  -- SP: 3 + 2 per level + title SP; spent = body SP + node costs
  -- titles can be lost (someone overtakes you), so the limit counts every title ever held, at most 3 SP each
  title_sp := least(90, 3 * greatest(jsonb_array_length(coalesce(k->'everTitles', '[]'::jsonb)), jsonb_array_length(coalesce(k->'titles', '[]'::jsonb))));
  total := 3 + 2 * (new.level - 1) + title_sp + case when coalesce((k->'gifts'->>'eden')::boolean, false) then new.level / 5 else 0 end;
  spent := body_sp;
  for s, n in select key, value::int from jsonb_each_text(coalesce(k->'nodes', '{}'::jsonb)) loop
    if n > 5 or n < 0 then raise exception 'a tree has five nodes'; end if;
    spent := spent + (array[0,1,2,4,6,10])[n + 1];
  end loop;
  if spent > total then raise exception 'more SP spent than earned'; end if;

  new.stats := jsonb_build_object(
    'hp',  least(coalesce((new.stats->>'hp')::int, 100), 400),
    'mp',  least(coalesce((new.stats->>'mp')::int, 40), 200),
    'str', least(coalesce((new.stats->>'str')::int, 10), 60),
    'int', least(coalesce((new.stats->>'int')::int, 10), 60),
    'agi', least(coalesce((new.stats->>'agi')::int, 10), 60));
  new.skills := coalesce((
    select jsonb_agg(sk) from jsonb_array_elements(new.skills) sk
    where not coalesce((sk->>'sovereign')::boolean, false) and coalesce((sk->>'power')::int, 0) <= 80
  ), '[]'::jsonb);
  new.masteries := coalesce((select jsonb_object_agg(key, least(greatest(value::int, 0), 10000)) from jsonb_each_text(new.masteries)), '{}'::jsonb);
  new.prana := least(new.prana, 999);
  return new;
end $$;

-- the god's gifts: a godly gift (a complete bottleneck requirement) or the Blessing of Eden
create or replace function public.elysium_gift(target uuid, gift text) returns void
language plpgsql security definer set search_path = public as $$
declare god uuid := (select id from public.characters where lower(alias) = 'i de bez');
begin
  if auth.uid() is null or auth.uid() <> god then raise exception 'only the god gives gifts'; end if;
  if gift not in ('godly', 'eden') then raise exception 'unknown gift'; end if;
  perform set_config('elysium.gifting', 'on', true);
  update public.characters set kit = jsonb_set(coalesce(kit, '{}'::jsonb), array['gifts', gift],
    case when gift = 'eden' then 'true'::jsonb else to_jsonb(coalesce((kit->'gifts'->>'godly')::int, 0) + 1) end, true)
  where id = target;
end $$;
revoke all on function public.elysium_gift(uuid, text) from public;
grant execute on function public.elysium_gift(uuid, text) to authenticated;

-- the judge's call log (for its rate limit)
create table if not exists public.judge_calls (id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now());
alter table public.judge_calls enable row level security;
drop policy if exists "own judge calls" on public.judge_calls;
create policy "own judge calls" on public.judge_calls for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert on public.judge_calls to authenticated;
grant usage on sequence public.judge_calls_id_seq to authenticated;

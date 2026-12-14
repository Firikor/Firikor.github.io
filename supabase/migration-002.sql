-- Elysium v2: species, starting location, mastery, manicules, prana, second magic type, world storms.
alter table public.characters add column if not exists species text not null default 'Human';
alter table public.characters add column if not exists origin text not null default 'The Main Continent';
alter table public.characters add column if not exists school2 text;
alter table public.characters add column if not exists masteries jsonb not null default '{}'::jsonb;
alter table public.characters add column if not exists manicules int not null default 0 check (manicules >= 0);
alter table public.characters add column if not exists prana int not null default 0 check (prana >= 0);
alter table public.characters alter column xp type bigint;
alter table public.characters alter column manicules type bigint;

create or replace function public.elysium_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_owner boolean := lower(new.alias) = 'i de bez';
  schools text[] := array['Electromagnetic','Kinetic','Thermal','Chemistry','Antimatter','Healing','Manipulation','Demon'];
  storms int := coalesce((select (value->>'count')::int from public.world where key = 'storms'), 0);
begin
  if tg_op = 'UPDATE' and lower(new.alias) <> lower(old.alias) then raise exception 'alias is permanent'; end if;
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    if not is_owner then
      new.species := old.species; new.origin := old.origin; new.affinity := old.affinity;
      if old.school2 is not null then new.school2 := old.school2; end if;
    end if;
  end if;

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

  -- XP to go from L to L+1 is 100 * 2^((L-1)/10); level is the inverse of its running total. Mortals peak at 998.
  new.level := greatest(1, least(998, 1 + floor(10 * log(2.0, (1 + greatest(new.xp, 0) * (power(2.0, 0.1) - 1) / 100)::numeric) + 1e-9)::int));
  new.stats := jsonb_build_object(
    'hp',  least(coalesce((new.stats->>'hp')::int, 100), 400),
    'mp',  least(coalesce((new.stats->>'mp')::int, 40), 200),
    'str', least(coalesce((new.stats->>'str')::int, 10), 60),
    'int', least(coalesce((new.stats->>'int')::int, 10), 60),
    'agi', least(coalesce((new.stats->>'agi')::int, 10), 60));
  new.skills := coalesce((
    select jsonb_agg(s) from jsonb_array_elements(new.skills) s
    where not coalesce((s->>'sovereign')::boolean, false) and coalesce((s->>'power')::int, 0) <= 80
  ), '[]'::jsonb);
  new.masteries := coalesce((select jsonb_object_agg(key, least(greatest(value::int, 0), 10000)) from jsonb_each_text(new.masteries)), '{}'::jsonb);
  new.prana := least(new.prana, 999);
  return new;
end $$;

-- the world: only the god can change it
create table if not exists public.world (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.world enable row level security;
drop policy if exists "world readable" on public.world;
create policy "world readable" on public.world for select using (true);
drop policy if exists "only the god shapes the world" on public.world;
create policy "only the god shapes the world" on public.world for all
  using (exists (select 1 from public.characters c where c.id = auth.uid() and lower(c.alias) = 'i de bez'))
  with check (exists (select 1 from public.characters c where c.id = auth.uid() and lower(c.alias) = 'i de bez'));
grant select on public.world to anon, authenticated;
grant insert, update on public.world to authenticated;
insert into public.world (key, value) values ('storms', '{"count":0}') on conflict (key) do nothing;

-- re-apply the guard to the god's existing row
update public.characters set wins = wins where lower(alias) = 'i de bez';

-- Elysium schema. Paste into Supabase → SQL Editor → Run.
-- Then: Authentication → Sign In / Providers → Email → turn OFF "Confirm email".
-- Then sign up on zebedi.co.uk/elysium/ as "i de beZ" straight away so nobody else can claim it.

create table if not exists public.characters (
  id uuid primary key references auth.users (id) on delete cascade,
  alias text not null check (alias ~ '^[A-Za-z0-9][A-Za-z0-9 _.\-]{1,23}$'),
  affinity text not null,
  level int not null default 1,
  xp int not null default 0 check (xp >= 0),
  gold int not null default 0 check (gold >= 0),
  stats jsonb not null default '{}'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  wins int not null default 0,
  losses int not null default 0,
  last_venture timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists characters_alias_key on public.characters (lower(alias));

create table if not exists public.posts (
  id bigint generated always as identity primary key,
  thread_id bigint references public.posts (id) on delete cascade,
  author uuid not null references public.characters (id) on delete cascade,
  alias text not null default '',
  title text check (title is null or char_length(title) <= 120),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists posts_thread_idx on public.posts (thread_id, created_at);

-- ── the guard: levels, stats and sovereign skills are decided here, not by the browser ──
create or replace function public.elysium_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_owner boolean := lower(new.alias) = 'i de bez';
begin
  if tg_op = 'UPDATE' and lower(new.alias) <> lower(old.alias) then
    raise exception 'alias is permanent';
  end if;
  if tg_op = 'UPDATE' and new.created_at <> old.created_at then
    new.created_at := old.created_at;
  end if;

  if is_owner then
    new.level := 999;
    new.stats := '{"hp":99999,"mp":99999,"str":9999,"int":9999,"agi":9999}'::jsonb;
    new.skills := '[
      {"name":"Manifest into Reality","power":99999,"cost":0,"kind":"manifest","sovereign":true},
      {"name":"Black Hole Punch","power":250000,"cost":0,"kind":"blackhole","sovereign":true},
      {"name":"Deletion Protocol","power":999999999,"cost":0,"kind":"delete","sovereign":true},
      {"name":"Power Steal","power":50000,"cost":0,"kind":"steal","sovereign":true}
    ]'::jsonb;
  else
    new.level := greatest(1, least(998, floor(sqrt(greatest(new.xp, 0) / 40.0))::int + 1));
    new.stats := jsonb_build_object(
      'hp',  least(coalesce((new.stats->>'hp')::int, 100), 400),
      'mp',  least(coalesce((new.stats->>'mp')::int, 40), 200),
      'str', least(coalesce((new.stats->>'str')::int, 10), 60),
      'int', least(coalesce((new.stats->>'int')::int, 10), 60),
      'agi', least(coalesce((new.stats->>'agi')::int, 10), 60));
    new.skills := coalesce((
      select jsonb_agg(s) from jsonb_array_elements(new.skills) s
      where not coalesce((s->>'sovereign')::boolean, false)
        and coalesce((s->>'power')::int, 0) <= 80
    ), '[]'::jsonb);
  end if;
  return new;
end $$;

drop trigger if exists elysium_guard on public.characters;
create trigger elysium_guard before insert or update on public.characters
  for each row execute function public.elysium_guard();

create or replace function public.elysium_post_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select alias into new.alias from public.characters where id = new.author;
  if new.alias is null then raise exception 'no character'; end if;
  if new.thread_id is null and coalesce(trim(new.title), '') = '' then raise exception 'threads need a title'; end if;
  if new.thread_id is not null then new.title := null; end if;
  new.created_at := now();
  return new;
end $$;

drop trigger if exists elysium_post_guard on public.posts;
create trigger elysium_post_guard before insert on public.posts
  for each row execute function public.elysium_post_guard();

-- ── row level security ──
alter table public.characters enable row level security;
alter table public.posts enable row level security;

drop policy if exists "characters readable" on public.characters;
create policy "characters readable" on public.characters for select using (true);
drop policy if exists "create own character" on public.characters;
create policy "create own character" on public.characters for insert with check (auth.uid() = id);
drop policy if exists "update own character" on public.characters;
create policy "update own character" on public.characters for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "posts readable" on public.posts;
create policy "posts readable" on public.posts for select using (true);
drop policy if exists "post as yourself" on public.posts;
create policy "post as yourself" on public.posts for insert with check (auth.uid() = author);
drop policy if exists "delete own posts, or any if sovereign" on public.posts;
create policy "delete own posts, or any if sovereign" on public.posts for delete using (
  auth.uid() = author
  or exists (select 1 from public.characters c where c.id = auth.uid() and lower(c.alias) = 'i de bez')
);

grant select on public.characters, public.posts to anon, authenticated;
grant insert, update on public.characters to authenticated;
grant insert, delete on public.posts to authenticated;
